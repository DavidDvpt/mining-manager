import { expect, it } from 'vitest';
import type { MiningProducedLineResponse } from '@/api/generated/model';
import { sumEarningsByType, totalEarnings } from './sessionEarnings';

it('sums TT and TTC by resource type and treats missing values as zero', () => {
  const lines = [
    { id: 'a', materialType: 'Refined Ore', qty: 10, unitTt: '1' },
    { id: 'b', materialType: 'Ore', qty: 5, unitTt: '1' },
    { id: 'c', materialType: 'Enmatter', qty: 5, unitTt: '1' },
    { id: 'd', materialType: 'Enmatter', qty: 5, unitTt: null },
    { id: 'e', materialType: null, qty: 2, unitTt: '3' },
  ] as MiningProducedLineResponse[];

  const byType = sumEarningsByType(lines);

  expect(byType).toEqual({
    ore: { tt: 15, ttc: 15 },
    enmatter: { tt: 5, ttc: 5 },
    treasure: { tt: 0, ttc: 0 },
    others: { tt: 6, ttc: 6 },
  });
  expect(totalEarnings(byType)).toEqual({ tt: 26, ttc: 26 });
});
