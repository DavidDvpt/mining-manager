import type { MiningProducedLineResponse } from '@/api/generated/model';
import { classify, types } from '../lootPanel/classifyMaterial';

export type ResourceType = (typeof types)[number];
export type Earnings = { tt: number; ttc: number };

/**
 * Sum the value of an open session's produced lines for each resource type.
 * Nothing is sold before the closing, so the TTC value is the TT value.
 */
export function sumEarningsByType(
  lines: MiningProducedLineResponse[],
): Record<ResourceType, Earnings> {
  const totals: Record<ResourceType, Earnings> = {
    ore: { tt: 0, ttc: 0 },
    enmatter: { tt: 0, ttc: 0 },
    treasure: { tt: 0, ttc: 0 },
    others: { tt: 0, ttc: 0 },
  };

  for (const line of lines) {
    const total = totals[classify(line.materialType).type];
    const tt = Number(line.unitTt ?? 0) * (line.qty ?? 0);

    total.tt += tt;
    total.ttc += tt;
  }

  return totals;
}

/** Add up the earnings of every resource type. */
export function totalEarnings(
  byType: Record<ResourceType, Earnings>,
): Earnings {
  return Object.values(byType).reduce(
    (sum, { tt, ttc }) => ({ tt: sum.tt + tt, ttc: sum.ttc + ttc }),
    { tt: 0, ttc: 0 },
  );
}
