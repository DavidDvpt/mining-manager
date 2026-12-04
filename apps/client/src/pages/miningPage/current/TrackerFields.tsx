import { CheckboxRHF, FormButtonsSection, InputRHF, useSafeFormContext } from '@em-app/form-rhf';
import { useTranslations } from '@/i18n/useTranslations';

export type Values = {
  avatarName: string;
  consent: boolean;
  file: FileList | undefined;
};

/** Render the fields and refusal action within the tracker form context. */
export function TrackerFields({
  pending,
  onRefuse,
}: {
  pending: boolean;
  onRefuse: (name: string) => Promise<void>;
}) {
  const { t } = useTranslations();
  const form = useSafeFormContext<Values>();
  const consent = form.watch('consent');
  return (
    <>
      <InputRHF name="avatarName" label={t('TRACKER.AVATAR')} maxLength={100} />
      <CheckboxRHF name="consent" label={t('TRACKER.CONSENT')} />
      {form.formState.errors.consent && (
        <p role="alert">{form.formState.errors.consent.message}</p>
      )}
      {consent && (
        <InputRHF type="file" name="file" label={t('TRACKER.FILE')} />
      )}
      <FormButtonsSection
        submitLabel={t('TRACKER.ACTIVATE')}
        cancelLabel={t('TRACKER.DECLINE')}
        submitDisabled={pending}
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

