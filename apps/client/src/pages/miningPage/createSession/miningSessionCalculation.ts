import type { TranslationKey } from '@/i18n/types';
import type {
  MiningEquipment,
  MiningSessionFormValues,
} from '@/shared/types/mining';
import { numericValue, parseNumber } from '@/shared/utils';
import type { UnstackableLotResponse } from '@/api/generated/model';
import {
  getAmplifierClicks,
  getMiningAmmoMultiplier,
  getMiningDecayMultiplier,
  toPositiveNumber,
} from '../utils';

type MiningSessionIssue = { path: string; message: TranslationKey };

type SelectedMiningTools = {
  finder?: MiningEquipment['finders'][number];
  finderLots: UnstackableLotResponse[];
  excavatorLots: UnstackableLotResponse[];
  amplifier?: MiningEquipment['amplifiers'][number];
  amplifierLots: UnstackableLotResponse[];
};

/** Return the minimum tier among selected owned tools; empty selection has no sockets. */
export function minimumTier(lots: UnstackableLotResponse[]): number {
  return lots.length ? Math.min(...lots.map((lot) => lot.tier ?? 0)) : 0;
}

/** Keep the selected prefix needed to cover the decay budget, with one finder for UL. */
export function selectUsefulFinders(
  lots: UnstackableLotResponse[],
  requiredDecay: number,
  limited: boolean,
): UnstackableLotResponse[] {
  if (!limited) return lots.slice(0, 1);
  const tolerance = Number.EPSILON * Math.max(1, requiredDecay) * 4;
  let total = 0;
  const lastNeeded = lots.findIndex((lot) => {
    total += toPositiveNumber(lot.tt);
    return total + tolerance >= requiredDecay;
  });
  return lastNeeded < 0 ? lots : lots.slice(0, lastNeeded + 1);
}

/** Price the decay of one owned tool instance at its original purchase ratio. */
function miningCostTtc(
  decay: number,
  limited: boolean,
  purchase?: { tt: number; ttc: number },
): number {
  if (
    !limited ||
    !purchase ||
    !(purchase.tt > 0) ||
    !Number.isFinite(purchase.ttc)
  ) {
    return decay;
  }
  return (decay * purchase.ttc) / purchase.tt;
}

/** Resolve the selected finder, excavators and amplifier to their owned lots. */
function selectMiningTools(
  values: MiningSessionFormValues,
  equipment: MiningEquipment,
): SelectedMiningTools {
  const firstLot = equipment.lots.find(
    (lot) => lot.id === values.finderLotIds[0],
  );
  const finder = equipment.finders.find(
    (item) => item.id === firstLot?.item.id,
  );
  const finderLots = [...new Set(values.finderLotIds)].flatMap((id) => {
    const lot = equipment.lots.find(
      (entry) => entry.id === id && entry.item.id === finder?.id,
    );
    return lot ? [lot] : [];
  });
  const excavatorLots = equipment.lots.filter(
    (lot) =>
      values.excavatorLotIds.includes(lot.id) &&
      equipment.excavators.some((item) => item.id === lot.item.id),
  );
  const amplifier = equipment.amplifiers.find(
    (item) => item.id === values.amplifierItemId,
  );
  const amplifierLots = equipment.lots.filter(
    (lot) => lot.item.id === amplifier?.id,
  );

  return { finder, finderLots, excavatorLots, amplifier, amplifierLots };
}

/** Derive available finder and excavator enhancer socket tiers. */
function calculateSocketTiers(
  finderLots: UnstackableLotResponse[],
  excavatorLots: UnstackableLotResponse[],
): { finderSocketTier: number; excavatorSocketTier: number } {
  return {
    finderSocketTier: minimumTier(finderLots),
    excavatorSocketTier: excavatorLots.reduce(
      (highest, lot) => Math.max(highest, lot.tier ?? 0),
      0,
    ),
  };
}

/** Calculate the finder decay and probe cost estimate for the selected click count. */
function calculateFinderCosts(
  values: MiningSessionFormValues,
  finder: SelectedMiningTools['finder'],
): { count: number; finderDecay: number; ammo: number } {
  const count = getMiningDecayMultiplier(values.searchType);
  const finderDecay =
    values.clicks * count * toPositiveNumber(finder?.economy.decay);
  const ammo =
    values.clicks *
    (finder?.details.ammoBurn ?? 0) *
    getMiningAmmoMultiplier(values.searchType) *
    0.05;

  return { count, finderDecay, ammo };
}

/** Count the clicks supported by selected amplifier lots. */
function calculateAmplifierClicks(
  values: MiningSessionFormValues,
  amplifier: SelectedMiningTools['amplifier'],
  amplifierLots: UnstackableLotResponse[],
): number {
  if (amplifier?.details.isLimited === false) return Infinity;

  return amplifierLots.reduce(
    (total, lot) =>
      total +
      getAmplifierClicks(
        lot.tt,
        amplifier?.economy.decay ?? null,
        1,
        values.searchType,
      ),
    0,
  );
}

/** Allocate finder decay to owned lots in ascending TT order. */
function allocateFinderDecayByLot(
  finderLots: UnstackableLotResponse[],
  finderDecay: number,
  finder: SelectedMiningTools['finder'],
): { finderDecayByLot: Record<string, number>; remainingDecay: number } {
  let remainingDecay = finderDecay;
  const finderDecayByLot = Object.fromEntries(
    [...finderLots]
      .sort(
        (first, second) =>
          toPositiveNumber(first.tt) - toPositiveNumber(second.tt),
      )
      .map((lot) => {
        const decay = Math.min(
          remainingDecay,
          finder?.details.isLimited ? toPositiveNumber(lot.tt) : remainingDecay,
        );
        remainingDecay = Math.max(0, remainingDecay - decay);
        return [lot.id, decay];
      }),
  );

  return { finderDecayByLot, remainingDecay };
}

/** Apply each lot's purchase ratio to its consumed finder decay. */
function calculateFinderTtcByLot(
  finderLots: UnstackableLotResponse[],
  finderDecayByLot: Record<string, number>,
  finder: SelectedMiningTools['finder'],
  equipment: MiningEquipment,
): Record<string, number> {
  return Object.fromEntries(
    finderLots.map((lot) => [
      lot.id,
      miningCostTtc(
        finderDecayByLot[lot.id],
        finder?.details.isLimited === true,
        equipment.toolPurchasePrices?.[lot.id],
      ),
    ]),
  );
}

/** Convert allocated finder decay into ammo consumption for each lot. */
function calculateFinderAmmoByLot(
  values: MiningSessionFormValues,
  finderLots: UnstackableLotResponse[],
  finderDecayByLot: Record<string, number>,
  finder: SelectedMiningTools['finder'],
  count: number,
): Record<string, number> {
  let remainingFinderClicks = values.clicks;
  const decayPerClick = count * toPositiveNumber(finder?.economy.decay);

  return Object.fromEntries(
    [...finderLots]
      .sort(
        (first, second) =>
          toPositiveNumber(first.tt) - toPositiveNumber(second.tt),
      )
      .map((lot) => {
        const rawClicks =
          decayPerClick > 0 ? finderDecayByLot[lot.id] / decayPerClick : 0;
        const tolerance = Number.EPSILON * Math.max(1, rawClicks) * 4;
        const usedClicks = Math.min(
          remainingFinderClicks,
          Math.ceil(rawClicks - tolerance),
        );
        remainingFinderClicks -= usedClicks;

        return [
          lot.id,
          usedClicks *
            (finder?.details.ammoBurn ?? 0) *
            getMiningAmmoMultiplier(values.searchType),
        ];
      }),
  );
}

/** Validate selected tools and report whether the finder needs more TT. */
function validateMiningSelections(
  values: MiningSessionFormValues,
  tools: SelectedMiningTools,
  finderTt: number,
  finderDecay: number,
  amplifierClicks: number,
): { issues: MiningSessionIssue[]; needsMoreFinderTt: boolean } {
  const { finder, finderLots, excavatorLots, amplifier, amplifierLots } = tools;
  const issues: MiningSessionIssue[] = [];

  if (
    !finder ||
    finderLots.length !== values.finderLotIds.length ||
    !finderLots.length
  ) {
    issues.push({
      path: 'finderLotIds',
      message: 'MINING.SETUP.INVALID_FINDERS',
    });
  }
  if (
    finder &&
    (finder.details.ammoBurn === null ||
      toPositiveNumber(finder.economy.decay) === 0)
  ) {
    issues.push({
      path: 'finderLotIds',
      message: 'MINING.SETUP.INCOMPLETE_FINDER',
    });
  }

  const needsMoreFinderTt =
    finder?.details.isLimited === true &&
    finderTt + Number.EPSILON * Math.max(1, finderTt, finderDecay) * 4 <
      finderDecay;
  if (
    finder?.details.isLimited &&
    (finderLots.some((lot) => lot.tt === null) || needsMoreFinderTt)
  ) {
    issues.push({
      path: 'finderLotIds',
      message: 'MINING.SETUP.FINDER_CAPACITY',
    });
  }
  if (
    excavatorLots.length !== values.excavatorLotIds.length ||
    !excavatorLots.length
  ) {
    issues.push({
      path: 'excavatorLotIds',
      message: 'MINING.SETUP.INVALID_EXCAVATORS',
    });
  }
  if (
    values.amplifierItemId &&
    (!amplifier ||
      !amplifierLots.length ||
      !toPositiveNumber(amplifier.economy.decay) ||
      amplifierClicks < values.clicks)
  ) {
    issues.push({
      path: 'amplifierItemId',
      message: 'MINING.SETUP.AMP_CAPACITY',
    });
  }

  return { issues, needsMoreFinderTt };
}

/** Validate enhancer sockets and derive the finder depth bonus. */
function calculateEnhancedFinderDepth(
  values: MiningSessionFormValues,
  equipment: MiningEquipment,
  finder: SelectedMiningTools['finder'],
  finderSocketTier: number,
  excavatorSocketTier: number,
  issues: MiningSessionIssue[],
): number | null {
  let depthBonusPercent = 0;

  for (const [field, tier, tool] of [
    ['enhancers', finderSocketTier, 'FINDER'],
    ['excavatorEnhancers', excavatorSocketTier, 'EXCAVATOR'],
  ] as const) {
    for (const [socket, id] of Object.entries(values[field])) {
      if (!id) continue;
      const enhancer = equipment.enhancers.find((item) => item.id === id);
      if (
        !enhancer ||
        enhancer.details.tool !== tool ||
        socket !== `s${enhancer.details.socket}` ||
        enhancer.details.socket > tier ||
        (equipment.enhancerStock[id] ?? 0) < 1
      ) {
        issues.push({
          path: `${field}.${socket}`,
          message: 'MINING.SETUP.INVALID_ENHANCER',
        });
      } else if (tool === 'FINDER' && enhancer.details.type === 'DEPTH') {
        depthBonusPercent += numericValue(enhancer.details.bonus);
      }
    }
  }

  const baseDepth = parseNumber(finder?.details.depth);
  const effectiveDepth =
    baseDepth === null
      ? null
      : baseDepth * (1 + depthBonusPercent / 100);

  return effectiveDepth === baseDepth ? null : effectiveDepth;
}

/** Price consumed amplifier decay using the purchase ratio of each selected lot. */
function calculateAmplifierTtc(
  values: MiningSessionFormValues,
  amplifier: SelectedMiningTools['amplifier'],
  amplifierLots: UnstackableLotResponse[],
  count: number,
  equipment: MiningEquipment,
): number {
  let remainingAmpClicks = values.clicks;

  return amplifierLots.reduce((total, lot) => {
    if (!amplifier || remainingAmpClicks <= 0) return total;
    const capacity = amplifier.details.isLimited
      ? getAmplifierClicks(
          lot.tt,
          amplifier.economy.decay,
          1,
          values.searchType,
        )
      : remainingAmpClicks;
    const usedClicks = Math.min(remainingAmpClicks, capacity);
    remainingAmpClicks -= usedClicks;
    const consumed =
      usedClicks * count * toPositiveNumber(amplifier.economy.decay);

    return (
      total +
      miningCostTtc(
        consumed,
        amplifier.details.isLimited,
        equipment.toolPurchasePrices?.[lot.id],
      )
    );
  }, 0);
}

/** Estimate costs and finder depth, derive eligible socket tiers, and report invalid selections. */
export function calculateMiningSession(
  values: MiningSessionFormValues,
  equipment: MiningEquipment,
) {
  const tools = selectMiningTools(values, equipment);
  const { finder, finderLots, excavatorLots, amplifier, amplifierLots } = tools;
  const { finderSocketTier, excavatorSocketTier } = calculateSocketTiers(
    finderLots,
    excavatorLots,
  );
  const { count, finderDecay, ammo } = calculateFinderCosts(values, finder);
  const finderTt = finderLots.reduce(
    (sum, lot) => sum + toPositiveNumber(lot.tt),
    0,
  );
  const amplifierClicks = calculateAmplifierClicks(
    values,
    amplifier,
    amplifierLots,
  );
  const amplifierCost = amplifier
    ? values.clicks * count * toPositiveNumber(amplifier.economy.decay)
    : 0;
  const { finderDecayByLot, remainingDecay } = allocateFinderDecayByLot(
    finderLots,
    finderDecay,
    finder,
  );
  const finderTtcByLot = calculateFinderTtcByLot(
    finderLots,
    finderDecayByLot,
    finder,
    equipment,
  );
  const finderTtc =
    Object.values(finderTtcByLot).reduce((sum, value) => sum + value, 0) +
    remainingDecay;
  const finderAmmoByLot = calculateFinderAmmoByLot(
    values,
    finderLots,
    finderDecayByLot,
    finder,
    count,
  );
  const { issues, needsMoreFinderTt } = validateMiningSelections(
    values,
    tools,
    finderTt,
    finderDecay,
    amplifierClicks,
  );
  const enhancedFinderDepth = calculateEnhancedFinderDepth(
    values,
    equipment,
    finder,
    finderSocketTier,
    excavatorSocketTier,
    issues,
  );
  const amplifierTtc = calculateAmplifierTtc(
    values,
    amplifier,
    amplifierLots,
    count,
    equipment,
  );

  return {
    finder,
    enhancedFinderDepth,
    finderLots,
    excavatorLots,
    finderSocketTier,
    excavatorSocketTier,
    amplifier,
    amplifierLots,
    finderDecay,
    finderDecayByLot,
    finderTtcByLot,
    finderAmmoByLot,
    needsMoreFinderTt,
    ammo,
    amplifierClicks,
    amplifierCost,
    total: ammo + finderDecay + amplifierCost,
    totalTtc: ammo + finderTtc + amplifierTtc,
    finderTtc,
    amplifierTtc,
    issues,
  };
}
