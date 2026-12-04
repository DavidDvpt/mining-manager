import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ModalForm } from '@em-app/form-rhf';
import { Button } from '@em-app/ui';
import { ChatLogReader, chatParserConfig, createBrowserChatLogSource, type ChatLogReaderError } from '@em-app/workers';
import { z } from 'zod';
import {
  getGetApiV1ProfileQueryKey,
  useGetApiV1Profile,
  usePatchApiV1Profile,
} from '@/api/generated/miningManagerAPI';
import { useTranslations } from '@/i18n/useTranslations';
import type { TranslationKey } from '@/i18n/types';
import { TrackerFields, type Values } from './TrackerFields';
import { getTrackerFileAvailability, pickTrackerFile, type TrackerFile } from './TrackerFileAccess';

/** Translate reader failures into permission recovery or restart instructions. */
function readerErrorKey(error: ChatLogReaderError): TranslationKey {
  if (error.code === 'permission-required') return 'TRACKER.PERMISSION_REQUIRED';
  return error.reconnectRequired ? 'TRACKER.RECONNECT_REQUIRED' : 'TRACKER.RESTART_REQUIRED';
}

/** Offer tracker settings and own the explicitly started reader for this session view. */
export function TrackerSettingsModal({
  requested,
  onRequestHandled,
}: {
  requested: boolean;
  onRequestHandled: () => void;
}) {
  const { t } = useTranslations();
  const profile = useGetApiV1Profile();
  const mutation = usePatchApiV1Profile();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<TranslationKey>();
  const [file, setFile] = useState<TrackerFile>();
  const [running, setRunning] = useState(false);
  const [eventCount, setEventCount] = useState(0);
  const offered = useRef(false);
  const reader = useRef<ChatLogReader>(undefined);
  const availability = getTrackerFileAvailability();

  useEffect(() => {
    if (!offered.current && profile.data) {
      offered.current = true;
      if (profile.data.chatTrackerConsent === null) setOpen(true);
    }
  }, [profile.data]);
  useEffect(() => {
    if (requested && profile.data) {
      setOpen(true);
      onRequestHandled();
    }
  }, [requested, profile.data, onRequestHandled]);
  useEffect(() => () => {
    reader.current?.dispose();
    reader.current = undefined;
  }, []);

  const schema = z.object({
    avatarName: z.string().max(100, t('TRACKER.AVATAR_ERROR')),
    consent: z.boolean().refine(Boolean, t('TRACKER.CONSENT_ERROR')),
  });

  /** Release the current reader and discard its local event count. */
  function stopTracking(): void {
    reader.current?.dispose();
    reader.current = undefined;
    setRunning(false);
    setEventCount(0);
  }

  /** Close the settings and release the draft handle while keeping an active reader alive. */
  function changeOpen(nextOpen: boolean): void {
    if (!nextOpen) {
      setFile(undefined);
      setError(undefined);
    }
    setOpen(nextOpen);
  }

  /** Select a single chat.log from the user gesture, without opening it for reading. */
  async function selectFile(): Promise<void> {
    if (getTrackerFileAvailability() !== 'available' || pending) return;
    setPending(true);
    setError(undefined);
    try {
      const selected = await pickTrackerFile();
      if (!selected) return;
      if (selected.name.toLowerCase() !== 'chat.log') {
        setFile(undefined);
        setError('TRACKER.WRONG_FILE');
      } else {
        setFile(selected);
      }
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === 'AbortError')) {
        setError('TRACKER.PICK_ERROR');
      }
    } finally {
      setPending(false);
    }
  }

  /** Save only the profile preference and avatar, returning whether the mutation succeeded. */
  async function save(name: string, consent: boolean): Promise<boolean> {
    try {
      const updated = await mutation.mutateAsync({
        data: { avatarName: name.trim() || null, chatTrackerConsent: consent },
      });
      queryClient.setQueryData(getGetApiV1ProfileQueryKey(), updated);
      return true;
    } catch {
      setError('TRACKER.ERROR');
      return false;
    }
  }

  /** Start local tracking only after a validated form submission and a successful permission check. */
  async function activate({ avatarName }: Values): Promise<void> {
    if (getTrackerFileAvailability() !== 'available' || pending) return;
    setError(undefined);
    if (!file) {
      setError('TRACKER.FILE_ERROR');
      return;
    }

    setPending(true);
    stopTracking();
    const source = createBrowserChatLogSource(file);
    const next = new ChatLogReader(source, {
      parsing: { categories: { ...chatParserConfig, claims: true, receivedItems: true, globals: true } },
      onEvent: () => setEventCount((count) => count + 1),
      onError: (failure) => {
        stopTracking();
        setFile(undefined);
        setError(readerErrorKey(failure));
      },
    });
    reader.current = next;
    let started = false;
    try {
      if (!(await source.hasReadPermission())) {
        setError('TRACKER.PERMISSION_REQUIRED');
        setFile(undefined);
        return;
      }
      if (reader.current !== next || !(await save(avatarName, true))) return;
      const result = await next.start();
      if (reader.current !== next) return;
      if (result.status === 'error') {
        setError(readerErrorKey(result.error));
        setFile(undefined);
      } else if (result.status === 'running') {
        started = true;
        setRunning(true);
        changeOpen(false);
      }
    } catch {
      setFile(undefined);
      setError('TRACKER.PERMISSION_REQUIRED');
    } finally {
      if (reader.current === next && !started) stopTracking();
      setPending(false);
    }
  }

  /** Stop the local tracker and persist refusal without requiring a selected file. */
  async function refuse(name: string): Promise<void> {
    if (pending) return;
    stopTracking();
    setFile(undefined);
    setError(undefined);
    setPending(true);
    try {
      if (await save(name, false)) changeOpen(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {running && (
        <p>
          {t('TRACKER.RUNNING').replace('{count}', String(eventCount))}{' '}
          <Button type="button" variant="ternary" size="small" onClick={stopTracking}>{t('TRACKER.STOP')}</Button>
        </p>
      )}
      {error && !open && <p role="alert">{t(error)}</p>}
      {profile.data && open && (
        <ModalForm<Values>
          open
          onOpenChange={changeOpen}
          title={t('TRACKER.TITLE')}
          description={t('TRACKER.DESCRIPTION')}
          schema={schema}
          defaultValues={{ avatarName: profile.data.avatarName ?? '', consent: false }}
          onSubmit={activate}
          pending={pending}
          submitLabel={t('TRACKER.ACTIVATE')}
          actions={null}
        >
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
