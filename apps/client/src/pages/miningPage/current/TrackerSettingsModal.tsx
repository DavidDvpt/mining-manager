import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ModalForm } from '@em-app/form-rhf';
import { Button } from '@em-app/ui';
import {
  ChatLogReader,
  chatParserConfig,
  createBrowserChatLogSource,
  type ChatEvent,
  type ChatLogReaderError,
} from '@em-app/workers';
import { z } from 'zod';
import {
  getGetApiV1ProfileQueryKey,
  useGetApiV1Profile,
  usePatchApiV1Profile,
} from '@/api/generated/miningManagerAPI';
import type { ProfileResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import type { TranslationKey } from '@/i18n/types';
import { TrackerFields, type Values } from './TrackerFields';
import { TrackerHelp } from './TrackerHelp';
import {
  getTrackerFileAvailability,
  pickTrackerFile,
  trackerAvailabilityMessage,
  type TrackerFile,
} from './TrackerFileAccess';

type TrackerStatus =
  'inactive' | 'starting' | 'running' | 'reconnect' | 'read-error';
type TrackerState = { status: TrackerStatus; message?: TranslationKey };

/** Map reader failures to a local recovery state without exposing file or chat data. */
function readerFailure(error: ChatLogReaderError): TrackerState {
  if (error.code === 'permission-required')
    return { status: 'reconnect', message: 'TRACKER.PERMISSION_REQUIRED' };
  if (error.code === 'file-unavailable')
    return { status: 'reconnect', message: 'TRACKER.RECONNECT_REQUIRED' };
  return { status: 'read-error', message: 'TRACKER.RESTART_REQUIRED' };
}

/** Manage the selected file and reader for one mounted session, forwarding only parsed events. */
export function TrackerSettingsModal({
  requested,
  onRequestHandled,
  onEvent,
  activity,
  latest,
}: {
  requested: boolean;
  onRequestHandled?: () => void;
  onEvent: (event: ChatEvent) => void;
  activity: string;
  latest?: string;
}) {
  const { t } = useTranslations();
  const profile = useGetApiV1Profile();
  const mutation = usePatchApiV1Profile();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<TranslationKey>();
  const [file, setFile] = useState<TrackerFile>();
  const [state, setState] = useState<TrackerState>();
  const offered = useRef(false);
  const reader = useRef<ChatLogReader>(undefined);
  const operation = useRef<symbol>(undefined);
  const availability = getTrackerFileAvailability();
  const consent = profile.data?.chatTrackerConsent;

  /** Dispose of the current reader and publish its new status. */
  const stopTracking = useCallback(
    (next: TrackerState = { status: 'inactive', message: 'TRACKER.INACTIVE' }) => {
      reader.current?.dispose();
      reader.current = undefined;
      setState(next);
    },
    [],
  );

  useEffect(() => {
    if (!offered.current && profile.data) {
      offered.current = true;
      if (profile.data.chatTrackerConsent === null) setOpen(true);
    }
  }, [profile.data]);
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

  /** Close the settings and release its draft handle while keeping an active reader alive. */
  function changeOpen(nextOpen: boolean): void {
    if (!nextOpen) {
      setFile(undefined);
      setError(undefined);
    }
    setOpen(nextOpen);
  }

  /** Select a single chat.log from the user gesture without opening it for reading. */
  async function selectFile(): Promise<void> {
    if (availability !== 'available') return;
    const token = beginOperation();
    if (!token) return;
    try {
      const selected = await pickTrackerFile();
      if (operation.current !== token || !selected) return;
      if (selected.name.toLowerCase() !== 'chat.log') {
        setFile(undefined);
        setError('TRACKER.WRONG_FILE');
      } else {
        setFile(selected);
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
      queryClient.setQueryData(getGetApiV1ProfileQueryKey(), updated);
      return updated;
    } catch {
      if (operation.current === token) setError('TRACKER.ERROR');
      return undefined;
    }
  }

  /** Verify local access and persisted consent before following a selected file from EOF. */
  async function activate({ avatarName }: Values): Promise<void> {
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
      const profileKey = getGetApiV1ProfileQueryKey();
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
          setFile(undefined);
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

      const next = new ChatLogReader(source, {
        parsing: {
          categories: {
            ...chatParserConfig,
            claims: true,
            receivedItems: true,
            globals: true,
          },
        },
        onEvent,
        /** Release the failed reader and report the recovery action for this session. */
        onError(failure) {
          if (reader.current !== next) return;
          stopTracking(readerFailure(failure));
        },
      });
      reader.current = next;
      const result = await next.start();
      if (reader.current !== next) return;
      if (result.status === 'running') {
        setState({ status: 'running' });
        changeOpen(false);
      } else {
        stopTracking(
          result.status === 'error' ? readerFailure(result.error) : undefined,
        );
        setFile(undefined);
      }
    } finally {
      finishOperation(token);
    }
  }

  /** Stop local tracking and persist refusal without requiring a selected file. */
  async function refuse(name: string): Promise<void> {
    const token = beginOperation();
    if (!token) return;
    stopTracking();
    setFile(undefined);
    try {
      const updated = await save(name.trim() || null, false, token);
      if (operation.current === token && updated?.chatTrackerConsent === false)
        changeOpen(false);
    } finally {
      finishOperation(token);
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
          {state?.status !== 'running' && <TrackerHelp />}
          {state?.status === 'running' && (
            <>
              {latest && (
                <p>{t('TRACKER.LATEST').replace('{category}', latest)}</p>
              )}
              <Button
                type="button"
                variant="ternary"
                size="small"
                onClick={() => stopTracking()}
              >
                {t('TRACKER.STOP')}
              </Button>
            </>
          )}
        </div>
      )}
      {profile.data && open && (
        <ModalForm<Values>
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
          <TrackerHelp />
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
