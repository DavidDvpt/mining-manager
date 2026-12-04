import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { TrackerSettingsModal } from './TrackerSettingsModal';

class TestResizeObserver { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); }
const picker = vi.fn();

const api = vi.hoisted(() => ({ profile: vi.fn(), save: vi.fn() }));
vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1Profile: api.profile,
  usePatchApiV1Profile: () => ({ mutateAsync: api.save, isPending: false }),
  getGetApiV1ProfileQueryKey: () => ['profile'],
}));

/** Provide a sidebar-like trigger for the controlled settings dialog. */
function Harness() {
  const [requested, setRequested] = useState(false);
  return <><button onClick={() => setRequested(true)}>Tracker settings</button><TrackerSettingsModal requested={requested} onRequestHandled={() => setRequested(false)} /><div>Manual entry</div></>;
}

/** Render the settings with an isolated query cache. */
function mount(consent: boolean | null) {
  api.profile.mockReturnValue({ data: { avatarName: 'Existing Avatar', chatTrackerConsent: consent } });
  return render(<QueryClientProvider client={new QueryClient()}><Harness /></QueryClientProvider>);
}
beforeEach(() => {
  api.save.mockReset();
  api.save.mockResolvedValue({ avatarName: 'Existing Avatar', chatTrackerConsent: false });
  picker.mockReset();
  vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('Win32');
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('showOpenFilePicker', picker);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('tracker settings', () => {
  it.each([true, false])('does not automatically open for consent %s', (consent) => {
    mount(consent);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Manual entry')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tracker settings' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('offers null consent and closes without saving, then offers it on a new visit', () => {
    const view = mount(null);
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.save).not.toHaveBeenCalled();
    view.unmount(); mount(null);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('requires explicit consent and a file before activation', async () => {
    let bytes = new Uint8Array();
    const queryPermission = vi.fn().mockResolvedValue('granted');
    /** Capture the current file data and simulate byte slices without browser picker UI. */
    const getFile = vi.fn(async () => {
      const current = bytes;
      return {
        size: current.length,
        lastModified: current.length,
        /** Return the requested byte range as an array buffer. */
        slice(start: number, end: number) {
          return { arrayBuffer: async () => current.slice(start, end).buffer };
        },
      };
    });
    picker.mockResolvedValue([{ name: 'chat.log', queryPermission, getFile }]);
    mount(null);
    expect((screen.getByLabelText('Entropia Universe avatar name') as HTMLInputElement).value).toBe('Existing Avatar');
    expect(screen.queryByRole('button', { name: 'Select chat.log' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    expect(await screen.findByText('Please authorize access to activate the tracker.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('I authorize the tracker to read my local chat.log'));
    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    expect(await screen.findByText('Select a file to activate the tracker.')).toBeTruthy();
    expect(api.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');
    expect(picker).toHaveBeenCalledExactlyOnceWith({ multiple: false });
    expect(queryPermission).not.toHaveBeenCalled();
    expect(getFile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ data: { avatarName: 'Existing Avatar', chatTrackerConsent: true } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(queryPermission).toHaveBeenCalledWith({ mode: 'read' });
    expect(getFile).toHaveBeenCalledTimes(1);
    bytes = new TextEncoder().encode('You have claimed a resource! (Oil)\r\n');
    await screen.findByText('Tracker active · Events detected: 1', {}, { timeout: 2000 });

    queryPermission.mockResolvedValue('denied');
    await screen.findByText(/Read permission is missing/, {}, { timeout: 2000 });
    expect(screen.getByText('Manual entry')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Stop tracking' })).toBeNull();
  });

  it('explains unavailable local file access and allows manual entry', async () => {
    vi.stubGlobal('showOpenFilePicker', undefined);
    mount(null);
    expect(screen.getByText(/This browser does not provide the local file access/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Select chat.log' })).toBeNull();
    expect((screen.getByRole('button', { name: 'Activate tracker' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Continue without tracker' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Manual entry')).toBeTruthy();
  });

  it('requires a secure context even if the native picker is present', () => {
    vi.stubGlobal('isSecureContext', false);
    mount(null);
    expect(screen.getByText(/Continuous tracking requires a secure connection/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Select chat.log' })).toBeNull();
    expect(picker).not.toHaveBeenCalled();
  });

  it('keeps settings open without reading or saving if the browser denies access', async () => {
    const getFile = vi.fn();
    const queryPermission = vi.fn().mockResolvedValue('denied');
    picker.mockResolvedValue([{ name: 'chat.log', queryPermission, getFile }]);
    mount(null);
    fireEvent.click(screen.getByLabelText('I authorize the tracker to read my local chat.log'));
    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');
    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    expect(await screen.findByText(/Read permission is missing/)).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(getFile).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
  });
  it('allows refusal without a file and saves the edited avatar', async () => {
    mount(null);
    fireEvent.change(screen.getByLabelText('Entropia Universe avatar name'), { target: { value: 'New Avatar' } });
    fireEvent.click(screen.getByLabelText('I authorize the tracker to read my local chat.log'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue without tracker' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ data: { avatarName: 'New Avatar', chatTrackerConsent: false } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Manual entry')).toBeTruthy();
  });
});
