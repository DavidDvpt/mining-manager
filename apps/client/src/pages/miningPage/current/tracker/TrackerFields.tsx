import {
  CheckboxRHF,
  FormButtonsSection,
  InputRHF,
  useSafeFormContext,
} from '@em-app/form-rhf';
import { useTranslations } from '@/i18n/useTranslations';
import type { TrackerFile, TrackerFormValues } from './tracker.types';
import type { getTrackerFileAvailability } from './tracker.utils';
import { TrackerFileAccess } from './TrackerFileAccess';

/** Render the profile fields, local file action and refusal action in the tracker form. */
export function TrackerFields({
  availability,
  file,
  pending,
  onPick,
  onRefuse,
}: {
  availability: ReturnType<typeof getTrackerFileAvailability>;
  file?: TrackerFile;
  pending: boolean;
  onPick: () => void;
  onRefuse: (name: string) => Promise<void>;
}) {
  const { t } = useTranslations();
  const form = useSafeFormContext<TrackerFormValues>();
  const consent = form.watch('consent');
  const available = availability === 'available';
  return (
    <>
      <InputRHF name="avatarName" label={t('TRACKER.AVATAR')} maxLength={100} />
      {available && <CheckboxRHF name="consent" label={t('TRACKER.CONSENT')} />}
      {form.formState.errors.consent && (
        <p role="alert">{form.formState.errors.consent.message}</p>
      )}
      <TrackerFileAccess
        availability={availability}
        file={file}
        consent={consent}
        pending={pending}
        onPick={onPick}
      />
      <FormButtonsSection
        submitLabel={t('TRACKER.ACTIVATE')}
        cancelLabel={t('TRACKER.DECLINE')}
        submitDisabled={pending || !available}
        cancelDisabled={pending}
        onCancel={(event) => {
          event.preventDefault();
          void form.trigger('avatarName').then((valid) => {
            if (valid) void onRefuse(form.getValues('avatarName'));
          });
        }}
      />
    </>
  );
}
