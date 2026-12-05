import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ModalForm } from '@em-app/form-rhf';
import {
  ChatLogReader,
  chatParserConfig,
  createBrowserChatLogSource,
  type ChatEvent,
} from '@em-app/workers';
import { z } from 'zod';
import {
  getGetApiV1ProfileQueryKey,
  useGetApiV1Me,
  useGetApiV1Profile,
  usePatchApiV1Profile,
} from '@/api/generated/miningManagerAPI';
import type { ProfileResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import type { TranslationKey } from '@/i18n/types';
import type {
  TrackerFile,
  TrackerState,
  TrackerFormValues,
} from './tracker.types';
import {
  getTrackerFileAvailability,
  pickTrackerFile,
  readerFailure,
  trackerAvailabilityMessage,
} from './tracker.utils';
import {
  loadTrackerPreferences,
  saveTrackerPreferences,
} from './tracker-storage';
import { TrackerFields } from './TrackerFields';
/** Restore local tracker preferences and manage the reader while Current is mounted. */
export function TrackerSettingsModal({
  requested,
  onRequestHandled,
  onEvent,
  activity,
  latest,
  onRunningChange,
  toggleRequested,
  onToggleHandled,
}: {
  requested: boolean;
  onRunningChange?: (running: boolean) => void;
  toggleRequested: boolean;
  onToggleHandled?: () => void;
  onRequestHandled?: () => void;
  onEvent: (event: ChatEvent) => void;
  activity: string;
  latest?: string;
}) {
  const { t } = useTranslations();
  const userId = useGetApiV1Me().data?.id;
  const profileKey = [...getGetApiV1ProfileQueryKey(), userId];
  const profile = useGetApiV1Profile({
    query: { queryKey: profileKey, enabled: Boolean(userId) },
  });
  const mutation = usePatchApiV1Profile();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<TranslationKey>();
  const [selectedFile, setSelectedFile] = useState<TrackerFile>();
  const [savedFile, setSavedFile] = useState<TrackerFile>();
  const file = selectedFile ?? savedFile;
  const [state, setState] = useState<TrackerState>();
  const offered = useRef(false);
  const reader = useRef<ChatLogReader>(undefined);
  const operation = useRef<symbol>(undefined);
  const availability = getTrackerFileAvailability();
  const consent = profile.data
    ? (profile.data.chatTrackerConsent ?? null)
    : undefined;
  /** Dispose of the current reader and publish its new status. */
  const stopTracking = useCallback(
    (
      next: TrackerState = { status: 'inactive', message: 'TRACKER.INACTIVE' },
    ) => {
      reader.current?.dispose();
      reader.current = undefined;
      onRunningChange?.(false);
      setState(next);
    },
    [onRunningChange],
  );

  /** Follow the supplied handle from EOF and report permission or read failures. */
  const startTracking = useCallback(
    async (handle: TrackerFile): Promise<boolean> => {
      stopTracking({ status: 'starting', message: 'TRACKER.STARTING' });
      const next = new ChatLogReader(createBrowserChatLogSource(handle), {
        parsing: {
          categories: {
            ...chatParserConfig,
            claims: true,
            receivedItems: true,
            globals: true,
          },
        },
        onEvent,
        /** Report errors only from the reader that currently owns the session. */
        onError(failure) {
          if (reader.current === next) stopTracking(readerFailure(failure));
        },
      });
      reader.current = next;
      const result = await next.start();
      if (reader.current !== next) return false;
      if (result.status === 'running') {
        onRunningChange?.(true);
        setState({ status: 'running' });
        return true;
      }
      stopTracking(
        result.status === 'error' ? readerFailure(result.error) : undefined,
      );
      return false;
    },
    [onEvent, onRunningChange, stopTracking],
  );

  /** Resume the remembered file when tracking is enabled. */
  useEffect(() => {
    if (consent !== true || availability !== 'available' || !userId) return;
    let active = true;
    void loadTrackerPreferences(userId).then((preferences) => {
      if (!active || !preferences) return;
      setSavedFile(preferences.file);
      if (reader.current || operation.current) return;
      if (preferences.enabled) void startTracking(preferences.file);
      else stopTracking();
    });
    return () => {
      active = false;
    };
  }, [availability, consent, userId, startTracking, stopTracking]);

  useEffect(() => {
    if (!toggleRequested) return;
    onToggleHandled?.();
    if (reader.current) {
      stopManually();
      return;
    }
    if (file)
      void activate({
        avatarName: profile.data?.avatarName ?? '',
        consent: true,
      });
    else {
      setOpen(true);
    }
  }, [toggleRequested]);

  useEffect(() => {
    if (!offered.current && consent !== undefined) {
      offered.current = true;
      if (consent === null) setOpen(true);
    }
  }, [consent]);
  useEffect(() => {
    if (requested && profile.data) {
      setOpen(true);
      onRequestHandled?.();
    }
  }, [requested, profile.data, onRequestHandled]);
  useLayoutEffect(
    () => () => {
      operation.current = undefined;
      reader.current?.dispose();
      reader.current = undefined;
    },
    [],
  );
  useLayoutEffect(() => {
    if (consent !== true && reader.current) stopTracking();
  }, [consent, stopTracking]);

  const schema = z.object({
    avatarName: z.string().max(100, t('TRACKER.AVATAR_ERROR')),
    consent: z.boolean().refine(Boolean, t('TRACKER.CONSENT_ERROR')),
  });

  /** Lock the local operation before awaiting a picker or profile request. */
  function beginOperation(): symbol | undefined {
    if (operation.current) return;
    const token = Symbol();
    operation.current = token;
    setPending(true);
    setError(undefined);
    return token;
  }

  /** Release the lock once the current operation finishes, ignoring results after unmount. */
  function finishOperation(token: symbol): void {
    if (operation.current !== token) return;
    operation.current = undefined;
    setPending(false);
  }

  /** Close the settings and discard unsaved changes without disrupting the reader. */
  function changeOpen(nextOpen: boolean): void {
    if (!nextOpen) {
      setSelectedFile(undefined);
      setError(undefined);
    }
    setOpen(nextOpen);
  }

  /** Select and validate the name of a chat.log handle from a user gesture. */
  async function selectFile(): Promise<void> {
    if (availability !== 'available') return;
    const token = beginOperation();
    if (!token) return;
    try {
      const selected = await pickTrackerFile();
      if (operation.current !== token || !selected) return;
      if (selected.name.toLowerCase() !== 'chat.log') {
        setSelectedFile(undefined);
        setError('TRACKER.WRONG_FILE');
      } else {
        setSelectedFile(selected);
        if (!reader.current) setState(undefined);
      }
    } catch (reason) {
      if (
        operation.current === token &&
        !(reason instanceof DOMException && reason.name === 'AbortError')
      ) {
        setError('TRACKER.PICK_ERROR');
      }
    } finally {
      finishOperation(token);
    }
  }

  /** Update tracker preferences and return the saved profile, or surface the save failure. */
  async function save(
    avatarName: string | null,
    chatTrackerConsent: boolean,
    token: symbol,
  ): Promise<ProfileResponse | undefined> {
    try {
      const updated = await mutation.mutateAsync({
        data: { avatarName, chatTrackerConsent },
      });
      queryClient.setQueryData(profileKey, updated);
      return updated;
    } catch {
      if (operation.current === token) setError('TRACKER.ERROR');
      return undefined;
    }
  }

  /** Verify local access and persisted consent before following a selected file from EOF. */
  async function activate({ avatarName }: TrackerFormValues): Promise<void> {
    if (availability !== 'available' || operation.current) return;
    if (!file) {
      setError('TRACKER.FILE_ERROR');
      return;
    }
    const token = beginOperation();
    if (!token) return;
    stopTracking({ status: 'starting', message: 'TRACKER.STARTING' });

    const source = createBrowserChatLogSource(file);
    try {
      const name = avatarName.trim() || null;
      const saved =
        queryClient.getQueryData<ProfileResponse>(profileKey) ?? profile.data;
      if (
        saved?.chatTrackerConsent !== true ||
        (saved.avatarName ?? null) !== name
      ) {
        const allowed = await source.hasReadPermission().catch(() => false);
        if (operation.current !== token) return;
        if (!allowed) {
          stopTracking(
            readerFailure({
              code: 'permission-required',
              reconnectRequired: true,
            }),
          );
          setSelectedFile(undefined);
          return;
        }
        const result = await save(name, true, token);
        if (operation.current !== token) return;
        if (result?.chatTrackerConsent !== true) {
          if (result) setError('TRACKER.ERROR');
          stopTracking();
          return;
        }
      }
      const updated =
        queryClient.getQueryData<ProfileResponse>(profileKey) ?? profile.data;
      if (updated?.chatTrackerConsent !== true) {
        stopTracking();
        return;
      }

      const running = await startTracking(file);
      if (!running || operation.current !== token) return;
      setSavedFile(file);
      if (userId) void saveTrackerPreferences(userId, { file, enabled: true });
      changeOpen(false);
    } finally {
      finishOperation(token);
    }
  }

  /** Stop local tracking and persist refusal without requiring a selected file. */
  async function refuse(name: string): Promise<void> {
    const token = beginOperation();
    if (!token) return;
    stopTracking();
    setSelectedFile(undefined);
    try {
      const updated = await save(name.trim() || null, false, token);
      if (updated?.chatTrackerConsent !== false) return;
      if (userId) void saveTrackerPreferences(userId);
      if (operation.current === token) {
        setSavedFile(undefined);
        changeOpen(false);
      }
    } finally {
      finishOperation(token);
    }
  }

  /** Stop the reader and retain the handle for an explicit restart. */
  function stopManually(): void {
    stopTracking();
    if (userId && savedFile) {
      void saveTrackerPreferences(userId, { file: savedFile, enabled: false });
    }
  }

  const statusMessage =
    availability !== 'available'
      ? trackerAvailabilityMessage[availability]
      : (state?.message ??
        (consent === true ? 'TRACKER.CONNECT_REQUIRED' : 'TRACKER.INACTIVE'));
  const alert = state?.status === 'reconnect' || state?.status === 'read-error';

  return (
    <>
      {!open && (
        <div>
          <p role={alert ? 'alert' : 'status'}>
            {state?.status === 'running' ? activity : t(statusMessage)}
          </p>
          {state?.status === 'running' && (
            <>
              {latest && (
                <p>{t('TRACKER.LATEST').replace('{category}', latest)}</p>
              )}
            </>
          )}
        </div>
      )}
      {profile.data && open && (
        <ModalForm<TrackerFormValues>
          open
          onOpenChange={changeOpen}
          title={t('TRACKER.TITLE')}
          description={t('TRACKER.DESCRIPTION')}
          schema={schema}
          defaultValues={{
            avatarName: profile.data.avatarName ?? '',
            consent: consent === true,
          }}
          onSubmit={activate}
          pending={pending}
          submitLabel={t('TRACKER.ACTIVATE')}
          actions={null}
        >
          {state?.status === 'starting' && (
            <p role="status">{t('TRACKER.STARTING')}</p>
          )}
          {alert && state?.message && <p role="alert">{t(state.message)}</p>}
          {error && <p role="alert">{t(error)}</p>}
          <TrackerFields
            availability={availability}
            file={file}
            pending={pending}
            onPick={() => void selectFile()}
            onRefuse={refuse}
          />
        </ModalForm>
      )}
    </>
  );
}
