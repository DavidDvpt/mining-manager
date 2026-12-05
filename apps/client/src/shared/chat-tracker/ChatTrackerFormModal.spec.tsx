import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  type QueryKey,
} from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { Link, MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { ChatLogReader } from '@em-app/workers';
import { ChatTrackerFormModal, TrackerHelp } from '.';

class TestResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

const picker = vi.fn();
let nextUser = 0;

const onEvent = vi.fn();
const manualRender = vi.fn();
const api = vi.hoisted(() => ({ save: vi.fn() }));

vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1Me: () =>
    useQuery({ queryKey: ['me'], queryFn: vi.fn(), enabled: false }),
  useGetApiV1Profile: ({ query }: { query: { queryKey: QueryKey } }) =>
    useQuery({ queryKey: query.queryKey, queryFn: vi.fn(), enabled: false }),
  usePatchApiV1Profile: () => ({ mutateAsync: api.save, isPending: false }),
  getGetApiV1ProfileQueryKey: () => ['profile'],
}));

/** Count renders of the manual entry UI alongside the tracker. */
function ManualEntry() {
  manualRender();

  return <button>Manual entry</button>;
}

/** Mount the shared tracker on a generic session and drive it with external controls. */
function Harness() {
  const { sessionId, view } = useParams();

  const [requested, setRequested] = useState(false);

  const [toggleRequested, setToggleRequested] = useState(false);

  const [running, setRunning] = useState(false);

  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <>
      <button onClick={() => setRequested(true)}>Tracker settings</button>
      {view === 'current' && (
        <button onClick={() => setToggleRequested(true)}>
          {running ? 'Stop tracking' : 'Start tracking'}
        </button>
      )}
      <button onClick={() => setHelpOpen(true)}>
        Tracker setup and troubleshooting
      </button>
      <Link to="/sessions/open/current">Go to current</Link>
      <Link to="/sessions/open/close">Go to close</Link>
      <Link to="/sessions/other/current">Go to other session</Link>
      <TrackerHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      {view === 'current' && (
        <ChatTrackerFormModal
          key={sessionId}
          categories={{ receivedItems: true }}
          onEvent={onEvent}
          requested={requested}
          onRequestHandled={() => setRequested(false)}
          toggleRequested={toggleRequested}
          onToggleHandled={() => setToggleRequested(false)}
          onRunningChange={setRunning}
        />
      )}
      <ManualEntry />
    </>
  );
}

/** Render the current session routes and seed the isolated profile cache with saved consent. */
function mount(consent: boolean | null) {
  const client = new QueryClient();
  const userId = String(++nextUser);
  const profileKey = ['profile', userId];

  client.setQueryData(['me'], { id: userId });
  client.setQueryData(profileKey, {
    userId,
    avatarName: 'Existing Avatar',
    chatTrackerConsent: consent,
  });

  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/sessions/open/current']}>
        <Routes>
          <Route path="/sessions/:sessionId/:view" element={<Harness />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { ...view, client, profileKey };
}

beforeEach(() => {
  onEvent.mockClear();
  manualRender.mockClear();
  api.save.mockReset();
  api.save.mockResolvedValue({
    avatarName: 'Existing Avatar',
    chatTrackerConsent: false,
  });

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
  it.each([null, false])(
    'does not start or request access with saved consent %s',
    (consent) => {
      const start = vi.spyOn(ChatLogReader.prototype, 'start');

      mount(consent);

      expect(picker).not.toHaveBeenCalled();
      expect(start).not.toHaveBeenCalled();
      expect(api.save).not.toHaveBeenCalled();
    },
  );

  it.each([true, false])(
    'does not automatically open for consent %s',
    (consent) => {
      mount(consent);

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByText('Manual entry')).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: 'Tracker settings' }));
      expect(screen.getByRole('dialog')).toBeTruthy();
    },
  );

  it('offers null consent and closes without saving, then offers it on a new visit', () => {
    const view = mount(null);
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.save).not.toHaveBeenCalled();

    view.unmount();
    mount(null);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('offers setup help without requesting local access', () => {
    mount(false);
    fireEvent.click(screen.getByText('Tracker setup and troubleshooting'));
    expect(
      screen.getByText(/Chrome and Microsoft Edge are recommended/),
    ).toBeTruthy();
    expect(screen.getByText(/Brave may not expose/)).toBeTruthy();
    expect(screen.getByText(/Firefox does not currently provide/)).toBeTruthy();
    expect(screen.getByText(/consent saved in your profile/)).toBeTruthy();
    expect(
      screen.getByText(/Selecting the file alone does not start reading/),
    ).toBeTruthy();
    expect(picker).not.toHaveBeenCalled();
    expect(screen.getByText('Manual entry')).toBeTruthy();
  });

  it('offers help alongside unavailable and reconnect states while keeping manual entry', async () => {
    vi.stubGlobal('showOpenFilePicker', undefined);
    const view = mount(true);
    fireEvent.click(screen.getByText('Tracker setup and troubleshooting'));
    expect(screen.getByText(/If permission is denied or lost/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Manual entry' })).toBeTruthy();
    view.unmount();

    vi.stubGlobal('showOpenFilePicker', picker);
    const queryPermission = vi.fn().mockResolvedValue('granted');

    picker.mockResolvedValue([
      {
        name: 'chat.log',
        queryPermission,
        getFile: vi.fn().mockResolvedValue({ size: 0, lastModified: 0 }),
      },
    ]);

    mount(true);

    fireEvent.click(screen.getByRole('button', { name: 'Tracker settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    await screen.findByText(/Tracker active/);

    queryPermission.mockResolvedValue('denied');
    await screen.findByText(
      /Read permission is missing/,
      {},
      { timeout: 2000 },
    );

    fireEvent.click(screen.getByText('Tracker setup and troubleshooting'));
    expect(screen.getByText(/If permission is denied or lost/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Manual entry' })).toBeTruthy();
  });

  it('requires explicit consent and a file before activation', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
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

    const { client, profileKey } = mount(null);
    api.save.mockResolvedValue({
      ...client.getQueryData<object>(profileKey),
      chatTrackerConsent: true,
    });
    expect(
      (
        screen.getByLabelText(
          'Entropia Universe avatar name',
        ) as HTMLInputElement
      ).value,
    ).toBe('Existing Avatar');
    expect(
      screen.queryByRole('button', { name: 'Select chat.log' }),
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    expect(
      await screen.findByText(
        'Please authorize access to activate the tracker.',
      ),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByLabelText(
        'I authorize the tracker to read my local chat.log',
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    expect(
      await screen.findByText('Select a file to activate the tracker.'),
    ).toBeTruthy();
    expect(api.save).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');
    expect(picker).toHaveBeenCalledExactlyOnceWith({ multiple: false });
    expect(queryPermission).not.toHaveBeenCalled();
    expect(getFile).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith({
        data: { avatarName: 'Existing Avatar', chatTrackerConsent: true },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(queryPermission).toHaveBeenCalledWith({ mode: 'read' });
    expect(getFile).toHaveBeenCalledTimes(1);

    const manualRenders = manualRender.mock.calls.length;
    bytes = new TextEncoder().encode(
      'You have claimed a resource! (Oil)\r\n' +
        'You received Component x (2) Value: 0.10 PED\r\n',
    );
    await waitFor(
      () =>
        expect(onEvent).toHaveBeenCalledExactlyOnceWith({
          category: 'receivedItems',
          type: 'item-received',
          payload: { item: 'Component', quantity: '2', ttValue: '0.10' },
        }),
      { timeout: 2000 },
    );
    expect(manualRender).toHaveBeenCalledTimes(manualRenders);
    expect(fetch).not.toHaveBeenCalled();
    expect(api.save).toHaveBeenCalledExactlyOnceWith({
      data: { avatarName: 'Existing Avatar', chatTrackerConsent: true },
    });

    fireEvent.click(screen.getByRole('link', { name: 'Go to close' }));
    fireEvent.click(screen.getByRole('link', { name: 'Go to current' }));
    await screen.findByText('Tracker active');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(picker).toHaveBeenCalledOnce();
    expect(api.save).toHaveBeenCalledOnce();

    queryPermission.mockResolvedValue('denied');
    await screen.findByText(
      /Read permission is missing/,
      {},
      { timeout: 2000 },
    );
    expect(screen.getByText('Manual entry')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start tracking' })).toBeTruthy();
  });

  it.each(['Go to close', 'Go to other session'])(
    'cleans up the active reader on navigation to %s',
    async (destination) => {
      const start = vi.spyOn(ChatLogReader.prototype, 'start');
      const dispose = vi.spyOn(ChatLogReader.prototype, 'dispose');
      const getFile = vi.fn().mockResolvedValue({ size: 0, lastModified: 0 });

      picker.mockResolvedValue([
        {
          name: 'chat.log',
          queryPermission: vi.fn().mockResolvedValue('granted'),
          getFile,
        },
      ]);

      mount(true);
      expect(
        screen.getByText(/Connect chat.log in tracker settings/),
      ).toBeTruthy();
      expect(start).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Tracker settings' }));
      expect(
        screen
          .getByRole('checkbox', {
            name: 'I authorize the tracker to read my local chat.log',
          })
          .getAttribute('aria-checked'),
      ).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
      await screen.findByText('chat.log selected.');
      const activate = screen.getByRole('button', { name: 'Activate tracker' });
      fireEvent.click(activate);
      fireEvent.click(activate);

      await screen.findByText('Tracker active');
      expect(start).toHaveBeenCalledOnce();
      expect(getFile).toHaveBeenCalledOnce();
      expect(api.save).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('link', { name: destination }));
      expect(dispose).toHaveBeenCalledOnce();
      expect(screen.queryByText(/Tracker active/)).toBeNull();
      expect(screen.getByRole('button', { name: 'Manual entry' })).toBeTruthy();

      if (destination === 'Go to close') {
        expect(start).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('link', { name: 'Go to current' }));
      }

      await screen.findByText('Tracker active');
      expect(start).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(picker).toHaveBeenCalledOnce();
      expect(api.save).not.toHaveBeenCalled();
    },
  );

  it('keeps a manual stop across navigation and restarts with the remembered file', async () => {
    const start = vi.spyOn(ChatLogReader.prototype, 'start');

    picker.mockResolvedValue([
      {
        name: 'chat.log',
        queryPermission: vi.fn().mockResolvedValue('granted'),
        getFile: vi.fn().mockResolvedValue({ size: 0, lastModified: 0 }),
      },
    ]);

    mount(true);

    fireEvent.click(screen.getByRole('button', { name: 'Tracker settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Stop tracking' }),
    );
    expect(screen.queryByText(/Tracker active/)).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: 'Go to close' }));
    fireEvent.click(screen.getByRole('link', { name: 'Go to current' }));
    await screen.findByText('Tracker inactive.');
    expect(start).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Start tracking' }));
    await screen.findByText('Tracker active');
    expect(start).toHaveBeenCalledTimes(2);
    expect(picker).toHaveBeenCalledOnce();
    expect(api.save).not.toHaveBeenCalled();
  });

  it('disposes of a pending reader when the session page unmounts', async () => {
    const dispose = vi.spyOn(ChatLogReader.prototype, 'dispose');
    let grant!: (value: PermissionState) => void;
    const permission = new Promise<PermissionState>((resolve) => {
      grant = resolve;
    });
    const getFile = vi.fn();

    picker.mockResolvedValue([
      { name: 'chat.log', queryPermission: () => permission, getFile },
    ]);

    const view = mount(true);

    fireEvent.click(screen.getByRole('button', { name: 'Tracker settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    await screen.findByText(/Starting the tracker/);

    view.unmount();

    await act(async () => {
      grant('granted');
    });
    expect(dispose).toHaveBeenCalledOnce();
    expect(getFile).not.toHaveBeenCalled();
  });

  it('does not start while the saved consent is pending or when the response declines it', async () => {
    const start = vi.spyOn(ChatLogReader.prototype, 'start');
    let respond!: (profile: {
      avatarName: string;
      chatTrackerConsent: boolean;
    }) => void;
    api.save.mockReturnValue(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
    const getFile = vi.fn();

    picker.mockResolvedValue([
      {
        name: 'chat.log',
        queryPermission: vi.fn().mockResolvedValue('granted'),
        getFile,
      },
    ]);

    mount(null);
    fireEvent.click(
      screen.getByLabelText(
        'I authorize the tracker to read my local chat.log',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledOnce());
    expect(start).not.toHaveBeenCalled();

    await act(async () => {
      respond({ avatarName: 'Existing Avatar', chatTrackerConsent: false });
    });
    expect(await screen.findByText(/Unable to save your choice/)).toBeTruthy();
    expect(start).not.toHaveBeenCalled();
    expect(getFile).not.toHaveBeenCalled();
  });

  it('reports read failures separately from a missing permission', async () => {
    picker.mockResolvedValue([
      {
        name: 'chat.log',
        queryPermission: vi.fn().mockResolvedValue('granted'),
        getFile: vi
          .fn()
          .mockRejectedValue(
            new DOMException('Private local filename', 'NotReadableError'),
          ),
      },
    ]);

    mount(true);

    fireEvent.click(screen.getByRole('button', { name: 'Tracker settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select chat.log' }));
    await screen.findByText('chat.log selected.');

    fireEvent.click(screen.getByRole('button', { name: 'Activate tracker' }));

    expect(await screen.findByText(/Chat log read error/)).toBeTruthy();
    expect(screen.queryByText(/Private local filename/)).toBeNull();
  });

  it('explains unavailable local file access and allows manual entry', async () => {
    vi.stubGlobal('showOpenFilePicker', undefined);
    mount(null);
    expect(
      screen.getByText(/This browser does not provide the local file access/),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Select chat.log' }),
    ).toBeNull();
    expect(
      (
        screen.getByRole('button', {
          name: 'Activate tracker',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    fireEvent.click(
      screen.getByRole('button', { name: 'Continue without tracker' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Manual entry')).toBeTruthy();
  });

  it('shows an incompatible browser even when consent was already saved', () => {
    const start = vi.spyOn(ChatLogReader.prototype, 'start');
    vi.stubGlobal('showOpenFilePicker', undefined);
    mount(true);
    expect(
      screen.getByText(/This browser does not provide the local file access/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Manual entry' })).toBeTruthy();
    expect(start).not.toHaveBeenCalled();
  });

  it('requires a secure context even if the native picker is present', () => {
    vi.stubGlobal('isSecureContext', false);
    mount(null);
    expect(
      screen.getByText(/Continuous tracking requires a secure connection/),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Select chat.log' }),
    ).toBeNull();
    expect(picker).not.toHaveBeenCalled();
  });

  it('keeps settings open without reading or saving if the browser denies access', async () => {
    const getFile = vi.fn();
    const queryPermission = vi.fn().mockResolvedValue('denied');

    picker.mockResolvedValue([{ name: 'chat.log', queryPermission, getFile }]);

    mount(null);
    fireEvent.click(
      screen.getByLabelText(
        'I authorize the tracker to read my local chat.log',
      ),
    );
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
    fireEvent.change(screen.getByLabelText('Entropia Universe avatar name'), {
      target: { value: 'New Avatar' },
    });
    fireEvent.click(
      screen.getByLabelText(
        'I authorize the tracker to read my local chat.log',
      ),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Continue without tracker' }),
    );
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith({
        data: { avatarName: 'New Avatar', chatTrackerConsent: false },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Manual entry')).toBeTruthy();
  });
});
