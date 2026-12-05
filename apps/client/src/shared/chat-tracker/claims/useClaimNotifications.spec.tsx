import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChatEvent } from '@em-app/workers';
import { useClaimNotifications } from './useClaimNotifications';
import { ClaimTracker } from './claim-tracker';
import type { ClaimTransition } from '@/shared/types/claim';

const mocked = vi.hoisted(() => ({ notify: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({
  toast: Object.assign(mocked.notify, { success: mocked.success }),
}));

/** Supply a test icon without depending on a session catalogue. */
function ResourceIcon() {
  return null;
}

/** Deliver a received item to the tracker callback. */
function item(name: string, quantity = '1', ttValue?: string): ChatEvent {
  return {
    category: 'receivedItems',
    type: 'item-received',
    payload: { item: name, quantity, ttValue },
  };
}

/** Deliver a claim discovery to the tracker callback. */
function found(resource: string): ChatEvent {
  return { category: 'claims', type: 'claim-found', payload: { resource } };
}

/** Confirm a detected depletion synchronously for this presentation-only test. */
function mountNotifications(tracker: ClaimTracker) {
  /** Simulate a successful write so presentation can emit the depletion toast. */
  function persist(transition: ClaimTransition, onDepleted: () => void) {
    if (transition.kind === 'depleted') {
      tracker.confirmDepletion(transition.claim.id);
      onDepleted();
    }
  }

  return renderHook(() =>
    useClaimNotifications(tracker, ResourceIcon, persist),
  );
}

describe('session claim notifications', () => {
  it('stacks discoveries and notifies once on a successful depletion across renders', () => {
    mocked.notify.mockClear();
    mocked.success.mockClear();
    const view = mountNotifications(new ClaimTracker());
    act(() => {
      view.result.current(item('Mineral Resource Deed'));
      view.result.current(found('Stone'));
      view.result.current(item('Energy Matter Resource Deed'));
      view.result.current(found('Oil'));
    });
    expect(mocked.notify).toHaveBeenCalledTimes(2);
    expect(mocked.notify.mock.calls[0][0]).toMatch(/Stone.*Ore/);
    expect(mocked.notify.mock.calls[1][0]).toMatch(/Oil.*Enmatter/);
    expect(mocked.notify.mock.calls[0][1]).toMatchObject({
      className: 'app-toast-claim app-toast-resource',
      icon: expect.objectContaining({ props: { resource: 'Stone' } }),
    });
    view.rerender();
    expect(mocked.notify).toHaveBeenCalledTimes(2);
    act(() => {
      view.result.current(item('Stone', '2', '0.10'));
      view.result.current({
        category: 'claims',
        type: 'claim-depleted',
        payload: {},
      });
      view.result.current({
        category: 'claims',
        type: 'claim-depleted',
        payload: {},
      });
    });
    expect(mocked.success).toHaveBeenCalledTimes(1);
    expect(mocked.success.mock.calls[0][0]).toMatch(/Stone.*2.*0.10/);
    view.unmount();
    const next = mountNotifications(new ClaimTracker());
    act(() =>
      next.result.current({
        category: 'claims',
        type: 'claim-depleted',
        payload: {},
      }),
    );
    expect(mocked.success).toHaveBeenCalledTimes(1);
  });
});
