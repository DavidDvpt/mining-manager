import { expect, it, vi } from 'vitest';
import type { ChatTrackerValue } from './chatTracker.types';
import { chatTrackerMenu } from './chatTrackerMenu';

/** Read the disabled state of each command, by translation key. */
function commands(tracker: Partial<ChatTrackerValue>, disabled: boolean) {
  const menu = chatTrackerMenu(
    (key) => key,
    {
      availability: 'available',
      pending: false,
      stop: vi.fn(),
      ...tracker,
    } as ChatTrackerValue,
    disabled,
  );
  return Object.fromEntries(
    (menu.children ?? []).map((entry) => [
      entry.label,
      Boolean(entry.disabled),
    ]),
  );
}

it('can always stop a running tracker, even when starting is disabled', () => {
  expect(commands({ status: 'running' }, true)).toMatchObject({
    'TRACKER.STOP': false,
    'TRACKER.SETTINGS_MENU': true,
  });
  expect(commands({ status: 'inactive' }, true)).toMatchObject({
    'TRACKER.START': true,
  });
  expect(commands({ status: 'inactive' }, false)).toMatchObject({
    'TRACKER.START': false,
  });
});

it('waits for the pending operation before starting or stopping', () => {
  expect(commands({ status: 'starting', pending: true }, false)).toMatchObject({
    'TRACKER.STOP': true,
  });
});
