import { ModalForm } from '@em-app/form-rhf';
import { z } from 'zod';
import { useTranslations } from '@/i18n/useTranslations';
import type { ChatTrackerProps, TrackerFormValues } from './tracker.types';
import { useChatTracker } from './useChatTracker';
import { trackerAvailabilityMessage } from './tracker.utils';
import { TrackerFields } from './TrackerFields';

/** Manage chat tracking and display its status and settings form. */
export function ChatTrackerFormModal(props: ChatTrackerProps) {
  const { t } = useTranslations();
  const tracker = useChatTracker(props);
  const { state, error, pending, consent, open, availability, profile } = tracker;
  const alert = state?.status === 'reconnect' || state?.status === 'read-error';
  const statusMessage =
    availability !== 'available'
      ? trackerAvailabilityMessage[availability]
      : (state?.message ??
        (consent === true ? 'TRACKER.CONNECT_REQUIRED' : 'TRACKER.INACTIVE'));
  const schema = z.object({
    avatarName: z.string().max(100, t('TRACKER.AVATAR_ERROR')),
    consent: z.boolean().refine(Boolean, t('TRACKER.CONSENT_ERROR')),
  });

  return (
    <>
      {!open && (
        <div>
          <p role={alert ? 'alert' : 'status'}>
            {t(state?.status === 'running' ? 'TRACKER.ACTIVE' : statusMessage)}
          </p>
        </div>
      )}
      {profile && open && (
    <ModalForm<TrackerFormValues>
      open
      onOpenChange={tracker.changeOpen}
      title={t('TRACKER.TITLE')}
      description={t('TRACKER.DESCRIPTION')}
      schema={schema}
      defaultValues={{ avatarName: profile.avatarName ?? '', consent: consent === true }}
      onSubmit={tracker.activate}
      pending={pending}
      submitLabel={t('TRACKER.ACTIVATE')}
      actions={null}
    >
      {state?.status === 'starting' && <p role="status">{t('TRACKER.STARTING')}</p>}
      {alert && state?.message && <p role="alert">{t(state.message)}</p>}
      {error && <p role="alert">{t(error)}</p>}
      <TrackerFields
        availability={tracker.availability}
        file={tracker.file}
        pending={pending}
        onPick={() => void tracker.selectFile()}
        onRefuse={tracker.refuse}
      />
    </ModalForm>
      )}
    </>
  );
}
