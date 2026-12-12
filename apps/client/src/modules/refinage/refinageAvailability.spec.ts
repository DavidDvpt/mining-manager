import { describe, expect, it } from 'vitest';
import type {
  MiningProducedLineResponse,
  RefinageRecipeResponse,
} from '@/api/generated/model';
import {
  getMiningLootQuantities,
  getRefinageMaximum,
} from './refinageAvailability';

const recipe = (requirements: Array<{ itemId: string; quantity: number }>) =>
  ({ id: 'recipe', requirements }) as RefinageRecipeResponse;

function line(
  itemId: string,
  qty: number,
  sessionId = 'session',
  endedAt: string | null = null,
) {
  return {
    itemId,
    qty,
    sessionId,
    session: { endedAt },
  } as MiningProducedLineResponse;
}

describe('refinement availability', () => {
  it('counts only positive produced loot from the open session and sums repeated resources', () => {
    const quantities = getMiningLootQuantities(
      [
        line('ore', 4),
        line('ore', 3),
        line('ore', 0),
        line('oil', -1),
        line('ore', 50, 'other'),
        line('oil', 20, 'session', '2026-01-01'),
      ],
      'session',
    );
    expect([...quantities]).toEqual([['ore', 7]]);
  });

  it.each([
    [[{ itemId: 'ore', quantity: 2 }], { ore: 601 }, 300],
    [
      [
        { itemId: 'ore', quantity: 2 },
        { itemId: 'oil', quantity: 3 },
      ],
      { ore: 10, oil: 9 },
      3,
    ],
    [
      [
        { itemId: 'ore', quantity: 1 },
        { itemId: 'oil', quantity: 1 },
      ],
      { ore: 10 },
      0,
    ],
    [
      [
        { itemId: 'ore', quantity: 1 },
        { itemId: 'ore', quantity: 2 },
      ],
      { ore: 8 },
      2,
    ],
    [[{ itemId: 'ore', quantity: 0 }], { ore: 8 }, 0],
    [[], { ore: 8 }, 0],
  ])(
    'calculates maximum for requirements %#',
    (requirements, quantities, expected) => {
      expect(
        getRefinageMaximum(
          recipe(requirements),
          new Map(Object.entries(quantities)),
        ),
      ).toBe(expected);
    },
  );
});
