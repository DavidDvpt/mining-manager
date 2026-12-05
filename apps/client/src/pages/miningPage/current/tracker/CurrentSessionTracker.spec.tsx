import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ChatEvent } from '@em-app/workers';
import { CurrentSessionTracker } from './CurrentSessionTracker';

const mocked = vi.hoisted(() => ({
  notify: vi.fn(),
  success: vi.fn(),
  receive: undefined as ((event: ChatEvent) => void) | undefined,
}));
vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1LootMining: () => ({}),
}));
vi.mock('sonner', () => ({
  toast: Object.assign(mocked.notify, { success: mocked.success }),
}));
vi.mock('./TrackerSettingsModal', () => ({
  /** Capture the worker callback for session lifecycle assertions. */
  TrackerSettingsModal: ({
    onEvent,
  }: {
    onEvent: (event: ChatEvent) => void;
  }) => {
    mocked.receive = onEvent;
    return null;
  },
}));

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

describe('session claim notifications', () => {
  it('stacks discoveries and notifies once on a successful depletion across renders', () => {
    mocked.notify.mockClear();
    mocked.success.mockClear();
    const view = render(<CurrentSessionTracker settings={null} />);
    act(() => {
      mocked.receive?.(item('Mineral Resource Deed'));
      mocked.receive?.(found('Stone'));
      mocked.receive?.(item('Energy Matter Resource Deed'));
      mocked.receive?.(found('Oil'));
    });
    expect(mocked.notify).toHaveBeenCalledTimes(2);
    expect(mocked.notify.mock.calls[0][0]).toMatch(/Stone.*Ore/);
    expect(mocked.notify.mock.calls[1][0]).toMatch(/Oil.*Enmatter/);
    expect(mocked.notify.mock.calls[0][1]).toMatchObject({
      className: 'app-toast-claim app-toast-resource',
      icon: expect.objectContaining({ props: { resource: 'Stone' } }),
    });
    view.rerender(<CurrentSessionTracker settings={null} />);
    expect(mocked.notify).toHaveBeenCalledTimes(2);
    act(() => {
      mocked.receive?.(item('Stone', '2', '0.10'));
      mocked.receive?.({
        category: 'claims',
        type: 'claim-depleted',
        payload: {},
      });
      mocked.receive?.({
        category: 'claims',
        type: 'claim-depleted',
        payload: {},
      });
    });
    expect(mocked.success).toHaveBeenCalledTimes(1);
    expect(mocked.success.mock.calls[0][0]).toMatch(/Stone.*2.*0.10/);
    view.unmount();
    render(<CurrentSessionTracker settings={null} />);
    act(() =>
      mocked.receive?.({
        category: 'claims',
        type: 'claim-depleted',
        payload: {},
      }),
    );
    expect(mocked.success).toHaveBeenCalledTimes(1);
  });
});
