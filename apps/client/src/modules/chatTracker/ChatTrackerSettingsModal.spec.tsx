import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatTrackerProvider } from './ChatTrackerProvider';
import { useChatTracker } from './chatTrackerContext';
import { loadTrackerPreferences } from './chatTrackerStorage';
import { fakeChatLog } from './testing/fakeChatLog';

const me = vi.hoisted(() => ({ id: 'settings-0' }));

vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1Me: () => ({ data: { id: me.id } }),
}));

class TestResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

let users = 0;
const picker = vi.fn();

/** Open the settings from a consumer, as the sidebar does. */
function Consumer() {
  const { status, openSettings } = useChatTracker();
  return (
    <>
      <output data-testid="status">{status}</output>
      <button onClick={openSettings}>open settings</button>
    </>
  );
}

async function openSettings() {
  me.id = `settings-${++users}`;
  render(
    <ChatTrackerProvider categories={{ claims: true }} onEvent={vi.fn()}>
      <Consumer />
    </ChatTrackerProvider>,
  );
  await settle();
  fireEvent.click(screen.getByText('open settings'));
}

async function settle() {
  await act(() => vi.advanceTimersByTimeAsync(0));
}

const activate = () => screen.getByRole('button', { name: 'Activate tracker' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('showOpenFilePicker', picker);
  picker.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('choosing the chat file', () => {
  it('starts tracking and remembers a valid chat.log', async () => {
    const log = fakeChatLog();
    picker.mockResolvedValue([log.handle]);
    await openSettings();
    expect(activate()).toHaveProperty('disabled', true);

    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await settle();
    expect(screen.getByText('chat.log selected.')).toBeTruthy();

    fireEvent.click(activate());
    await settle();
    expect(screen.getByTestId('status').textContent).toBe('running');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await loadTrackerPreferences(me.id)).toEqual({
      file: log.handle,
      enabled: true,
    });
  });

  it('rejects another file without remembering it', async () => {
    picker.mockResolvedValue([fakeChatLog('', 'notes.txt').handle]);
    await openSettings();

    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await settle();
    expect(screen.getByRole('alert').textContent).toMatch(
      /Select the chat.log file/,
    );
    expect(activate()).toHaveProperty('disabled', true);
    expect(await loadTrackerPreferences(me.id)).toBeUndefined();
  });

  it('shows nothing when the picker is cancelled', async () => {
    picker.mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    await openSettings();

    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await settle();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('status').textContent).toBe('inactive');
  });
});

describe('incompatible browsers', () => {
  it('explains that a secure connection is required', async () => {
    vi.stubGlobal('isSecureContext', false);
    await openSettings();
    expect(screen.getByText(/requires a secure connection/)).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Select chat.log' }),
    ).toBeNull();
    expect(activate()).toHaveProperty('disabled', true);
  });

  it('explains that the browser lacks the file picker', async () => {
    vi.stubGlobal('showOpenFilePicker', undefined);
    await openSettings();
    expect(
      screen.getByText(/does not provide the local file access/),
    ).toBeTruthy();
    expect(activate()).toHaveProperty('disabled', true);
  });
});
