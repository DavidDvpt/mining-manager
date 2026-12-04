import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { TrackerSettingsModal } from './TrackerSettingsModal';

class TestResizeObserver { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); }
vi.stubGlobal('ResizeObserver', TestResizeObserver);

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
beforeEach(() => { api.save.mockReset(); api.save.mockResolvedValue({ avatarName: 'Existing Avatar', chatTrackerConsent: false }); });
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
    mount(null);
    expect((screen.getByLabelText('Entropia Universe avatar name') as HTMLInputElement).value).toBe('Existing Avatar');
    expect(screen.queryByLabelText('Select chat.log')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    expect(await screen.findByText('Please authorize access to activate the tracker.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('I authorize the tracker to read my local chat.log'));
    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    expect(await screen.findByText('Select a file to activate the tracker.')).toBeTruthy();
    expect(api.save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Select chat.log'), { target: { files: [new File([''], 'chat.log')] } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ data: { avatarName: 'Existing Avatar', chatTrackerConsent: true } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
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
