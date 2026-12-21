import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  ChatLogReader,
  chatParserConfig,
  createBrowserChatLogSource,
} from '@em-app/workers';
import { useGetApiV1Me } from '@/api/generated/miningManagerAPI';
import type { TranslationKey } from '@/i18n/types';
import type {
  ChatTrackerProviderProps,
  ChatTrackerValue,
  TrackerFile,
  TrackerState,
} from './chatTracker.types';
import { ChatTrackerContext } from './chatTrackerContext';
import {
  availabilityMessage,
  getTrackerAvailability,
  isChatLog,
  pickTrackerFile,
  readerFailure,
  requestReadPermission,
} from './chatTrackerFile';
import {
  loadTrackerPreferences,
  saveTrackerPreferences,
} from './chatTrackerStorage';
import { ChatTrackerSettingsModal } from './ChatTrackerSettingsModal';
import { ChatTrackerHelp } from './ChatTrackerHelp';

const inactive: TrackerState = {
  status: 'inactive',
  message: 'TRACKER.INACTIVE',
};
const starting: TrackerState = {
  status: 'starting',
  message: 'TRACKER.STARTING',
};
const running: TrackerState = { status: 'running', message: 'TRACKER.ACTIVE' };

/** Follow the user's local chat.log and deliver parsed events to `onEvent`. */
export function ChatTrackerProvider({
  categories,
  onEvent,
  children,
}: ChatTrackerProviderProps) {
  const userId = useGetApiV1Me().data?.id;
  const [availability] = useState(getTrackerAvailability);
  const [state, setState] = useState<TrackerState>(() =>
    availability === 'available'
      ? inactive
      : { status: 'unavailable', message: availabilityMessage[availability] },
  );
  const [file, setFile] = useState<TrackerFile>();
  const [selected, setSelected] = useState<TrackerFile>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsError, setSettingsError] = useState<TranslationKey>();
  const [helpOpen, setHelpOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const reader = useRef<ChatLogReader>(undefined);
  const consumer = useRef({ categories, onEvent });
  useLayoutEffect(() => {
    consumer.current = { categories, onEvent };
  }, [categories, onEvent]);

  /** Dispose of the current reader and publish the next state. */
  const stopReader = useCallback((next: TrackerState = inactive) => {
    reader.current?.dispose();
    reader.current = undefined;
    setState(next);
  }, []);

  /** Follow the handle from EOF; the reader itself checks read permission. */
  const startReader = useCallback(
    async (handle: TrackerFile): Promise<boolean> => {
      stopReader(starting);
      const next = new ChatLogReader(createBrowserChatLogSource(handle), {
        parsing: {
          categories: { ...chatParserConfig, ...consumer.current.categories },
        },
        onEvent: (event) => {
          // DEBUG TEMPORAIRE : retirer après diagnostic
          console.log('[chat-tracker] event', event);
          consumer.current.onEvent(event);
        },
        onError: (failure) => {
          // DEBUG TEMPORAIRE : retirer après diagnostic
          console.error('[chat-tracker] error', failure);
          if (reader.current === next) stopReader(readerFailure(failure));
        },
      });
      reader.current = next;
      console.log('[chat-tracker] start', handle);
      const result = await next.start();
      // DEBUG TEMPORAIRE : retirer après diagnostic
      console.log('[chat-tracker] start result', result);
      if (reader.current !== next) return false;
      if (result.status === 'running') {
        setState(running);
        return true;
      }
      stopReader(
        result.status === 'error' ? readerFailure(result.error) : inactive,
      );
      return false;
    },
    [stopReader],
  );

  /** Resume the remembered file for this user, and stop when the page unmounts. */
  useEffect(() => {
    if (!userId || availability !== 'available') return;
    let active = true;
    void loadTrackerPreferences(userId).then((preferences) => {
      if (!active || !preferences) return;
      setFile(preferences.file);
      if (preferences.enabled && !reader.current)
        void startReader(preferences.file);
    });
    return () => {
      active = false;
      reader.current?.dispose();
      reader.current = undefined;
      setFile(undefined);
      setState(inactive);
    };
  }, [userId, availability, startReader]);

  /** Run one user operation at a time; the task starts synchronously in the gesture. */
  function run(task: () => Promise<void>): void {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    void task().finally(() => {
      busy.current = false;
      setPending(false);
    });
  }

  /** Start on a handle and remember it as enabled once reading succeeds. */
  async function follow(handle: TrackerFile): Promise<boolean> {
    const ok = await startReader(handle);
    if (ok) {
      setFile(handle);
      if (userId)
        void saveTrackerPreferences(userId, { file: handle, enabled: true });
    }
    return ok;
  }

  /** Open or close the settings, discarding an unconfirmed selection on close. */
  function changeSettingsOpen(open: boolean): void {
    if (!open) {
      setSelected(undefined);
      setSettingsError(undefined);
    }
    setSettingsOpen(open);
  }

  function pick(): void {
    run(async () => {
      setSettingsError(undefined);
      try {
        const chosen = await pickTrackerFile();
        if (!chosen) return;
        if (isChatLog(chosen)) setSelected(chosen);
        else {
          setSelected(undefined);
          setSettingsError('TRACKER.WRONG_FILE');
        }
      } catch {
        setSettingsError('TRACKER.PICK_ERROR');
      }
    });
  }

  function activate(): void {
    const handle = selected ?? file;
    if (!handle) {
      setSettingsError('TRACKER.FILE_ERROR');
      return;
    }
    run(async () => {
      if (await follow(handle)) changeSettingsOpen(false);
    });
  }

  function forget(): void {
    stopReader();
    setFile(undefined);
    if (userId) void saveTrackerPreferences(userId);
    changeSettingsOpen(false);
  }

  const value: ChatTrackerValue = {
    ...state,
    availability,
    hasFile: Boolean(file),
    pending,
    start: () => {
      if (availability !== 'available' || reader.current) return;
      if (!file) changeSettingsOpen(true);
      else run(async () => void (await follow(file)));
    },
    stop: () => {
      stopReader();
      if (userId && file)
        void saveTrackerPreferences(userId, { file, enabled: false });
    },
    resume: () => {
      if (!file) return;
      run(async () => {
        if (await requestReadPermission(file)) await follow(file);
        else
          setState({
            status: 'permission-required',
            message: 'TRACKER.PERMISSION_DENIED',
          });
      });
    },
    openSettings: () => changeSettingsOpen(true),
    openHelp: () => setHelpOpen(true),
  };

  return (
    <ChatTrackerContext.Provider value={value}>
      {children}
      <ChatTrackerSettingsModal
        open={settingsOpen}
        availability={availability}
        fileReady={Boolean(selected ?? file)}
        canForget={Boolean(file)}
        pending={pending}
        error={settingsError}
        onOpenChange={changeSettingsOpen}
        onPick={pick}
        onActivate={activate}
        onForget={forget}
      />
      <ChatTrackerHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
    </ChatTrackerContext.Provider>
  );
}
