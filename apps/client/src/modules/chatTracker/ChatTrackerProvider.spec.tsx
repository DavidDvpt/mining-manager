import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatTrackerProvider } from './ChatTrackerProvider';
import { ChatTrackerStatus } from './ChatTrackerStatus';
import { useChatTracker } from './chatTrackerContext';
import {
  loadTrackerPreferences,
  saveTrackerPreferences,
} from './chatTrackerStorage';
import { fakeChatLog, systemLine } from './testing/fakeChatLog';

const me = vi.hoisted(() => ({ id: 'user-0' }));

vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1Me: () => ({ data: { id: me.id } }),
}));

class TestResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

const claim = (resource: string) =>
  systemLine(`You have claimed a resource! (${resource})`);
let users = 0;
const onEvent = vi.fn();
const picker = vi.fn();

/** Expose the tracker commands as plain buttons. */
function Controls() {
  const tracker = useChatTracker();
  return (
    <>
      <output data-testid="status">{tracker.status}</output>
      <button onClick={tracker.start}>start</button>
      <button onClick={tracker.stop}>stop</button>
      <button onClick={tracker.openSettings}>settings</button>
      <ChatTrackerStatus />
    </>
  );
}

/** Mount the tracker for a new user, optionally with remembered preferences. */
async function mount(preferences?: {
  file: ReturnType<typeof fakeChatLog>;
  enabled: boolean;
}) {
  me.id = `user-${++users}`;
  if (preferences)
    await saveTrackerPreferences(me.id, {
      file: preferences.file.handle,
      enabled: preferences.enabled,
    });
  const view = render(
    <ChatTrackerProvider categories={{ claims: true }} onEvent={onEvent}>
      <Controls />
    </ChatTrackerProvider>,
  );
  await settle();
  return view;
}

/** Let pending promises settle, then advance the reader's polling timer. */
async function settle(ms = 0) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

const poll = () => settle(1000);
const status = () => screen.getByTestId('status').textContent;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('showOpenFilePicker', picker);
  onEvent.mockReset();
  picker.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('automatic resume', () => {
  it('follows the remembered file from its end without any action', async () => {
    const log = fakeChatLog(`${claim('Old')}\n`);
    await mount({ file: log, enabled: true });

    expect(status()).toBe('running');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(picker).not.toHaveBeenCalled();

    log.append(claim('Oil'));
    await poll();
    expect(onEvent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: 'claim-found',
        payload: expect.objectContaining({ resource: 'Oil' }),
      }),
    );
  });

  it('stays stopped when the user stopped it, keeping the file', async () => {
    const log = fakeChatLog();
    await mount({ file: log, enabled: false });
    expect(status()).toBe('inactive');

    fireEvent.click(screen.getByText('start'));
    await settle();
    expect(status()).toBe('running');
    expect(picker).not.toHaveBeenCalled();
  });

  it('does not reuse another user’s file on the same browser', async () => {
    await mount({ file: fakeChatLog(), enabled: true });
    const view = await mount();
    expect(screen.getAllByTestId('status').at(-1)?.textContent).toBe(
      'inactive',
    );
    view.unmount();
  });
});

describe('permission requested again', () => {
  it('resumes on the same file when the user grants access', async () => {
    const log = fakeChatLog();
    log.setPermission('prompt');
    await mount({ file: log, enabled: true });

    expect(status()).toBe('permission-required');
    expect(screen.getByRole('alert').textContent).toMatch(
      /asking again for access/,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await settle();
    expect(status()).toBe('running');
    expect(picker).not.toHaveBeenCalled();
  });

  it('keeps offering Resume when the user refuses', async () => {
    const log = fakeChatLog();
    log.setPermission('prompt');
    log.answerRequestWith('denied');
    await mount({ file: log, enabled: true });

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await settle();
    expect(status()).toBe('permission-required');
    expect(screen.getByRole('alert').textContent).toMatch(/was denied/);
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
  });

  it('asks to select the file again when it no longer exists', async () => {
    const log = fakeChatLog();
    // jsdom's DOMException does not extend Error as browsers' does; use the same name.
    log.handle.getFile = () =>
      Promise.reject(
        Object.assign(new Error('gone'), { name: 'NotFoundError' }),
      );
    await mount({ file: log, enabled: true });

    expect(status()).toBe('read-error');
    expect(screen.getByRole('alert').textContent).toMatch(
      /can no longer be found/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});

describe('start and stop', () => {
  it('opens the settings when no file is remembered', async () => {
    await mount();
    fireEvent.click(screen.getByText('start'));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('restarts from the end of the file after a stop, and remembers the stop', async () => {
    const log = fakeChatLog();
    await mount({ file: log, enabled: true });

    fireEvent.click(screen.getByText('stop'));
    await settle();
    expect(status()).toBe('inactive');
    expect(await loadTrackerPreferences(me.id)).toMatchObject({
      enabled: false,
    });

    log.append(claim('Missed'));
    await poll();
    expect(onEvent).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('start'));
    await settle();
    log.append(claim('Oil'));
    await poll();
    expect(onEvent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        payload: expect.objectContaining({ resource: 'Oil' }),
      }),
    );
    expect(await loadTrackerPreferences(me.id)).toMatchObject({
      enabled: true,
    });
  });

  it('stops with a read error when the file cannot be read while tracking', async () => {
    const log = fakeChatLog();
    await mount({ file: log, enabled: true });
    log.handle.getFile = () => Promise.reject(new Error('disk'));
    await poll();
    expect(status()).toBe('read-error');
    expect(screen.getByRole('alert').textContent).toMatch(/read error/);
  });

  it('stops reading when the page leaves and keeps tracking enabled', async () => {
    const log = fakeChatLog();
    const view = await mount({ file: log, enabled: true });
    view.unmount();

    log.append(claim('Oil'));
    await poll();
    expect(onEvent).not.toHaveBeenCalled();
    expect(await loadTrackerPreferences(me.id)).toMatchObject({
      enabled: true,
    });
  });

  it('forgets the file and its preferences', async () => {
    await mount({ file: fakeChatLog(), enabled: true });
    fireEvent.click(screen.getByText('settings'));
    fireEvent.click(screen.getByRole('button', { name: 'Forget file' }));
    await settle();
    expect(status()).toBe('inactive');
    expect(await loadTrackerPreferences(me.id)).toBeUndefined();
  });
});

describe('event delivery', () => {
  it('delivers only the categories the consumer asked for', async () => {
    const log = fakeChatLog();
    await mount({ file: log, enabled: true });
    log.append(systemLine('You received Iron Stone x (2) Value: 0.10 PED'));
    await poll();
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('keeps the order of lines appended at once', async () => {
    const log = fakeChatLog();
    await mount({ file: log, enabled: true });
    log.append(claim('Oil'), claim('Iron Stone'));
    await poll();
    expect(onEvent.mock.calls.map(([event]) => event.payload.resource)).toEqual(
      ['Oil', 'Iron Stone'],
    );
  });
});
