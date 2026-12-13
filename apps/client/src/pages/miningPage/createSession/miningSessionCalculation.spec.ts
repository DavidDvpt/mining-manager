import { describe, expect, it } from 'vitest';
import type {
  FinderResponse,
  ExcavatorResponse,
  FinderAmplifierResponse,
  EnhancerResponse,
  UnstackableLotResponse,
} from '@/api/generated/model';
import { miningSessionFormDefaultValues } from './miningSessionFormSchema';
import {
  calculateMiningSession,
  minimumTier,
  selectUsefulFinders,
} from './miningSessionCalculation';
import { MiningEquipment } from '@/shared';

/** Build typed catalogue and owned-lot fixtures for session calculation regressions. */
function fixture(limited = true) {
  const finder = {
    id: 'finder',
    name: 'Finder',
    economy: { decay: '0.1' },
    details: { ammoBurn: 10, isLimited: limited },
  } as FinderResponse;
  const excavator = {
    id: 'excavator',
    name: 'Excavator',
    details: { isLimited: limited },
  } as ExcavatorResponse;
  const amplifier = {
    id: 'amp',
    name: 'Amp',
    economy: { decay: '2' },
    details: { isLimited: limited },
  } as FinderAmplifierResponse;
  /** Build one available tool lot with current TT and tier. */
  const lot = (
    id: string,
    item: typeof finder | typeof excavator | typeof amplifier,
    tt: string,
    tier = 0,
  ) =>
    ({
      id,
      userId: 'user',
      type: 'TOOL',
      isDefault: false,
      createdAt: '',
      updatedAt: null,
      item,
      tt,
      tier,
      qty: 1,
      reserved: 0,
      finalValuation: tt,
      isActive: true,
    }) as UnstackableLotResponse;
  const equipment: MiningEquipment = {
    finders: [finder],
    excavators: [excavator],
    amplifiers: [amplifier],
    enhancers: [],
    enhancerStock: {},
    lots: [
      lot('f1', finder, '0.6', 4),
      lot('f2', finder, '0.6'),
      lot('e1', excavator, '0'),
      lot('a1', amplifier, '183'),
      lot('a2', amplifier, '183'),
    ],
  };
  const values = {
    ...miningSessionFormDefaultValues,
    clicks: 10,
    planet: 'planet',
    finderLotIds: ['f1', 'f2'],
    excavatorLotIds: ['e1'],
  };
  return { equipment, values };
}

describe('mining session calculations', () => {
  it.each([
    ['E', 5, 1],
    ['O', 10, 1],
    ['OE', 15, 2],
  ] as const)(
    'calculateFinderCosts prices ammo and finder decay for %s',
    (searchType, ammo, decay) => {
      const { equipment, values } = fixture(false);
      const estimate = calculateMiningSession(
        { ...values, searchType, finderLotIds: ['f1'] },
        equipment,
      );
      expect(estimate.ammo).toBe(ammo);
      expect(estimate.finderDecay).toBe(decay);
      expect(estimate.finderAmmoByLot.f1).toBe(ammo / 0.05);
    },
  );

  it('pools TT only from selected finders and uses their lowest tier', () => {
    const { equipment, values } = fixture();
    const estimate = calculateMiningSession(values, equipment);
    expect(estimate.issues).toEqual([]);
    expect(minimumTier(estimate.finderLots)).toBe(0);
    expect(
      calculateMiningSession(
        { ...values, finderLotIds: ['f1'] },
        equipment,
      ).issues.some((issue) => issue.path === 'finderLotIds'),
    ).toBe(true);
  });

  it('selectMiningTools resolves only the selected owned tool lots', () => {
    const { equipment, values } = fixture();
    const estimate = calculateMiningSession(
      { ...values, finderLotIds: ['f2'], amplifierItemId: 'amp' },
      equipment,
    );

    expect(estimate.finder?.id).toBe('finder');
    expect(estimate.finderLots.map((lot) => lot.id)).toEqual(['f2']);
    expect(estimate.excavatorLots.map((lot) => lot.id)).toEqual(['e1']);
    expect(estimate.amplifier?.id).toBe('amp');
    expect(estimate.amplifierLots.map((lot) => lot.id)).toEqual(['a1', 'a2']);
  });

  it('calculateSocketTiers uses the minimum finder tier and maximum excavator tier', () => {
    const { equipment, values } = fixture();
    equipment.lots[0].tier = 4;
    equipment.lots[1].tier = 2;
    equipment.lots[2].tier = 6;
    const estimate = calculateMiningSession(values, equipment);

    expect(estimate.finderSocketTier).toBe(2);
    expect(estimate.excavatorSocketTier).toBe(6);
  });

  it('preserves the primary finder and trims trailing lots once covered', () => {
    const { equipment } = fixture();
    const [first, second] = equipment.lots;
    const sufficient = { ...first, id: 'sufficient', tt: '1' };
    expect(selectUsefulFinders([first, sufficient, second], 1, true)).toEqual([
      first,
      sufficient,
    ]);
    expect(
      selectUsefulFinders([first, second, { ...first, id: 'third' }], 1, true),
    ).toHaveLength(2);
    expect(selectUsefulFinders([first, second], 1, false)).toEqual([first]);
  });

  it('allocateFinderDecayByLot consumes finder TT in ascending order', () => {
    const { equipment, values } = fixture();
    equipment.lots[0].tt = '1';
    equipment.lots[1].tt = '0.8';
    const estimate = calculateMiningSession(values, equipment);
    expect(estimate.finderLots.map((lot) => lot.id)).toEqual(['f1', 'f2']);
    expect(estimate.finderDecayByLot.f1).toBeCloseTo(0.2);
    expect(estimate.finderDecayByLot.f2).toBe(0.8);
  });

  it('calculateFinderAmmoByLot assigns whole clicks to lots that run out mid-click', () => {
    const { equipment, values } = fixture();
    equipment.lots[0].tt = '0.65';
    equipment.lots[1].tt = '1';
    const estimate = calculateMiningSession(values, equipment);

    expect(estimate.finderAmmoByLot).toEqual({ f1: 70, f2: 30 });
  });

  it('calculateFinderTtcByLot applies each limited tool lot purchase ratio', () => {
    const { equipment, values } = fixture();
    equipment.lots[0].tt = '0.65';
    equipment.lots[1].tt = '1';
    equipment.toolPurchasePrices = {
      f1: { tt: 1, ttc: 1.5 },
      f2: { tt: 1, ttc: 2 },
    };
    const estimate = calculateMiningSession(values, equipment);
    expect(estimate.finderAmmoByLot).toEqual({ f1: 70, f2: 30 });
    expect(estimate.finderTtcByLot.f1).toBeCloseTo(0.975);
    expect(estimate.finderTtcByLot.f2).toBeCloseTo(0.7);
  });

  it('calculateAmplifierTtc prices only the amplifier lots consumed by this session', () => {
    const { equipment, values } = fixture();
    equipment.toolPurchasePrices = {
      a1: { tt: 100, ttc: 125 },
      a2: { tt: 100, ttc: 140 },
    };
    const estimate = calculateMiningSession(
      { ...values, amplifierItemId: 'amp' },
      equipment,
    );

    expect(estimate.amplifierTtc).toBe(25);
  });

  it('calculateAmplifierTtc estimates TTC using markup only on L tools and leaves ammo at TT', () => {
    const { equipment, values } = fixture();
    equipment.toolPurchasePrices = {
      f1: { tt: 1, ttc: 1.5 },
      f2: { tt: 1, ttc: 1.5 },
      a1: { tt: 100, ttc: 125 },
    };
    equipment.amplifiers[0].economy.avgMuPercent = '145';
    const estimate = calculateMiningSession(
      { ...values, amplifierItemId: 'amp' },
      equipment,
    );
    expect(estimate.total).toBe(26);
    expect(estimate.totalTtc).toBe(31.5);
    equipment.finders[0].details.isLimited = false;
    equipment.amplifiers[0].details.isLimited = false;
    const unlimited = calculateMiningSession(
      { ...values, amplifierItemId: 'amp' },
      equipment,
    );
    expect(unlimited.totalTtc).toBe(unlimited.total);
  });

  it('defaults missing L markup to TT and never charges a flat markup on unused amplifiers', () => {
    const { equipment, values } = fixture();
    equipment.amplifiers[0].economy.avgMuPlus = '3';
    const estimate = calculateMiningSession(
      { ...values, amplifierItemId: 'amp' },
      equipment,
    );
    expect(estimate.totalTtc).toBe(26);
    expect(calculateMiningSession(values, equipment).totalTtc).toBe(6);
  });

  it('calculateAmplifierClicks discards each amplifier residue before summing capacities', () => {
    const { equipment, values } = fixture();
    expect(
      calculateMiningSession({ ...values, amplifierItemId: 'amp' }, equipment)
        .amplifierClicks,
    ).toBe(182);
    expect(
      calculateMiningSession(
        { ...values, amplifierItemId: 'amp', searchType: 'OE' },
        equipment,
      ).amplifierClicks,
    ).toBe(90);
  });

  it('allows repairable unlimited tools despite their low current TT', () => {
    const { equipment, values } = fixture(false);
    const estimate = calculateMiningSession(
      {
        ...values,
        clicks: 10000,
        finderLotIds: ['f1'],
        amplifierItemId: 'amp',
      },
      equipment,
    );
    expect(estimate.issues).toEqual([]);
    expect(estimate.amplifierClicks).toBe(Infinity);
  });

  it('validateMiningSelections reports insufficient finder TT and invalid tool selections', () => {
    const { equipment, values } = fixture();
    equipment.lots[0].tt = '0.2';
    const estimate = calculateMiningSession(
      {
        ...values,
        finderLotIds: ['f1'],
        excavatorLotIds: ['missing'],
        amplifierItemId: 'missing',
      },
      equipment,
    );

    expect(estimate.needsMoreFinderTt).toBe(true);
    expect(estimate.issues.map((issue) => issue.path)).toEqual([
      'finderLotIds',
      'excavatorLotIds',
      'amplifierItemId',
    ]);
  });

  it('calculateEnhancedFinderDepth validates sockets and applies finder depth enhancers', () => {
    const { equipment, values } = fixture();
    equipment.finders[0].details.depth = '100';
    equipment.lots[0].tier = 2;
    equipment.lots[1].tier = 2;
    equipment.enhancers = [
      {
        id: 'depth',
        details: { tool: 'FINDER', type: 'DEPTH', socket: 1, bonus: '10' },
      } as EnhancerResponse,
    ];
    equipment.enhancerStock.depth = 1;
    const estimate = calculateMiningSession(
      { ...values, enhancers: { s1: 'depth' } },
      equipment,
    );

    expect(estimate.enhancedFinderDepth).toBeCloseTo(110);
    expect(estimate.issues).toEqual([]);

    const invalidSocket = calculateMiningSession(
      { ...values, enhancers: { s2: 'depth' } },
      equipment,
    );
    expect(invalidSocket.enhancedFinderDepth).toBeNull();
    expect(invalidSocket.issues).toEqual([
      {
        path: 'enhancers.s2',
        message: 'MINING.SETUP.INVALID_ENHANCER',
      },
    ]);
  });
});
