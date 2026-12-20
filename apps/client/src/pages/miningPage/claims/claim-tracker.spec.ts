import { describe, expect, it } from 'vitest';
import type { ChatEvent } from '@em-app/workers';
import { ClaimTracker } from './claim-tracker';
import { ClaimPersistence } from './claim-persistence';
import type { ClaimResponse, SessionLootResponse } from '@/api/generated/model';

it('resumes persisted claims before extraction without creating them again', async () => {
  const persistence = new ClaimPersistence();
  const claim = {
    id: 'existing',
    itemId: 'stone',
    item: { name: 'Stone' },
    qty: 2,
    value: '0.26',
    createdAt: '2026-01-01',
    depleted: false,
  } as ClaimResponse;
  const catalogue = [{ id: 'stone', type: 'O' }] as SessionLootResponse[];

  await persistence.initialize(async () => ({ claims: [claim], catalogue }));
  await persistence.initialize(async () => {
    throw new Error('Already initialized');
  });
  persistence.tracker.process(item('Stone', '1', '0.13'));
  const transition = persistence.tracker.process(depleted);
  expect(transition).toMatchObject({
    kind: 'depleted',
    claim: { persistedId: 'existing', quantity: '3', tt: '0.39' },
  });
  if (transition?.kind !== 'depleted') throw new Error('Expected depletion');

  const calls: unknown[][] = [];
  persistence.persist(
    transition,
    {
      catalogue: async () => catalogue,
      create: async () => {
        throw new Error('Must reuse the persisted claim');
      },
      deplete: async (...args) => {
        calls.push(args);
        return claim;
      },
      read: async () => claim,
      publish: async () => undefined,
      onError: () => {
        throw new Error('Unexpected persistence failure');
      },
    },
    () => undefined,
  );
  await Promise.resolve();
  await Promise.resolve();

  expect(calls).toEqual([['existing', 3]]);
});

/** Build a received-item event with exact string values. */
function item(item: string, quantity = '1', ttValue?: string): ChatEvent {
  return {
    category: 'receivedItems',
    type: 'item-received',
    payload: { item, quantity, ttValue },
  };
}

/** Build a claim discovery event. */
function found(resource: string): ChatEvent {
  return {
    category: 'claims',
    type: 'claim-found',
    payload: { resource, timestamp: '12:00:00' },
  };
}

const depleted: ChatEvent = {
  category: 'claims',
  type: 'claim-depleted',
  payload: {},
};

describe('ClaimTracker', () => {
  it('correlates mixed deeds and maintains unlimited FIFO claims with exact totals', () => {
    const tracker = new ClaimTracker();
    const pairs = [
      ['Mineral Resource Deed', 'Stone'],
      ['Energy Matter Resource Deed', 'Oil'],
      ['Mineral Resource Deed', 'Stone'],
      ['Energy Matter Resource Deed', 'Gas'],
    ];
    for (const [deed, resource] of pairs) {
      tracker.process(item(deed));
      expect(tracker.process(found(resource))).toMatchObject({
        kind: 'found',
        claim: {
          resource,
          type: deed.startsWith('Mineral') ? 'Ore' : 'Enmatter',
          status: 'active',
        },
      });
    }
    expect(tracker.active).toHaveLength(4);
    tracker.process(item('Stone', '9007199254740993', '0.10'));
    tracker.process(item('Stone', '2', '0.20'));
    tracker.process(item('Unrelated', '99', '10'));
    expect(tracker.active[0]).toMatchObject({
      quantity: '9007199254740995',
      tt: '0.30',
    });
    expect(tracker.active[2].quantity).toBe('0');
    expect(tracker.process(depleted)).toMatchObject({
      kind: 'depleted',
      claim: {
        resource: 'Stone',
        quantity: '9007199254740995',
        tt: '0.30',
        status: 'finalizing',
      },
    });
    expect(tracker.active).toHaveLength(4);
    tracker.confirmDepletion(tracker.active[0].id);
    expect(tracker.active).toHaveLength(3);
    expect(tracker.process(depleted)).toMatchObject({ kind: 'diagnostic' });
    tracker.process(item('Stone', '3'));
    expect(tracker.active[1].quantity).toBe('3');
  });

  it('does not assign ambiguous deeds or depletion without an extraction', () => {
    const tracker = new ClaimTracker();
    tracker.process(item('Mineral Resource Deed'));
    tracker.process(item('Energy Matter Resource Deed'));
    expect(tracker.process(found('Oil'))).toMatchObject({ kind: 'diagnostic' });
    tracker.process(item('Mineral Resource Deed'));
    tracker.process(found('Stone'));
    expect(tracker.process(depleted)).toMatchObject({ kind: 'diagnostic' });
    expect(tracker.active).toHaveLength(1);
    expect(new ClaimTracker().active).toHaveLength(0);
  });

  it('does not choose between claims of different types with the same resource name', () => {
    const tracker = new ClaimTracker();
    tracker.process(item('Mineral Resource Deed'));
    tracker.process(found('Same'));
    tracker.process(item('Energy Matter Resource Deed'));
    tracker.process(found('Same'));
    expect(tracker.process(item('Same'))).toMatchObject({ kind: 'diagnostic' });
    expect(tracker.active.map((claim) => claim.quantity)).toEqual(['0', '0']);
  });
});
