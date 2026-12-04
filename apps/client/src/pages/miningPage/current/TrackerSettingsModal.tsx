import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ModalForm } from '@em-app/form-rhf';
import { z } from 'zod';
import {
  getGetApiV1ProfileQueryKey,
  useGetApiV1Profile,
  usePatchApiV1Profile,
} from '@/api/generated/miningManagerAPI';
import { useTranslations } from '@/i18n/useTranslations';
import { TrackerFields, type Values } from './TrackerFields';

/** Offer tracker preferences once per visit and save choices to the profile. */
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
  const [error, setError] = useState(false);
  const offered = useRef(false);
  useEffect(() => {
    if (!offered.current && profile.data) {
      offered.current = true;
      if (profile.data.chatTrackerConsent === null) setOpen(true);
    }
  }, [profile.data]);
  useEffect(() => {
    if (requested && profile.data) {
      setError(false);
      setOpen(true);
      onRequestHandled();
    }
  }, [requested, profile.data, onRequestHandled]);
  const schema = z
    .object({
      avatarName: z.string().max(100, t('TRACKER.AVATAR_ERROR')),
      consent: z.boolean(),
      file: z.custom<FileList | undefined>(),
    })
    .superRefine((values, ctx) => {
      if (!values.consent)
        ctx.addIssue({
          code: 'custom',
          path: ['consent'],
          message: t('TRACKER.CONSENT_ERROR'),
        });
      else if (!values.file?.length)
        ctx.addIssue({
          code: 'custom',
          path: ['file'],
          message: t('TRACKER.FILE_ERROR'),
        });
    });
  /** Persist the chosen consent and avatar, retaining the dialog on failure. */
  const save = async (name: string, consent: boolean): Promise<void> => {
    setError(false);
    try {
      const updated = await mutation.mutateAsync({
        data: { avatarName: name.trim() || null, chatTrackerConsent: consent },
      });
      queryClient.setQueryData(getGetApiV1ProfileQueryKey(), updated);
      setOpen(false);
    } catch {
      setError(true);
    }
  };

  if (!profile.data || !open) return null;
  return (
  <ModalForm<Values>
    open
    onOpenChange={setOpen}
    title={t('TRACKER.TITLE')}
    description={t('TRACKER.DESCRIPTION')}
    schema={schema}
    defaultValues={{
      avatarName: profile.data.avatarName ?? '',
      consent: false,
      file: undefined,
    }}
    onSubmit={(values) => save(values.avatarName, true)}
    pending={mutation.isPending}
    submitLabel={t('TRACKER.ACTIVATE')}
    actions={null}
  >
    {error && <p role="alert">{t('TRACKER.ERROR')}</p>}
    <TrackerFields
      pending={mutation.isPending}
      onRefuse={(name) => save(name, false)}
    />
  </ModalForm>
  );
}
