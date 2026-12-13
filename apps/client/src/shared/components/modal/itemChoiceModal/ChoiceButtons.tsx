import { useFormContext, useWatch } from 'react-hook-form';
import { FormButtonsSection } from '@em-app/form-rhf';
import { useTranslations } from '@/i18n/useTranslations';
import type { ChoiceButtonsProps, ChoiceValues } from '@/shared/types/modal';

/** Disable confirmation until the form selection still identifies an available instance. */
export function ChoiceButtons({
  lots,
  onCancel,
}: ChoiceButtonsProps): import('react').JSX.Element {
  const lotId = useWatch<ChoiceValues>({ name: 'lotId' });
  const {
    formState: { isSubmitting },
  } = useFormContext<ChoiceValues>();
  const { t } = useTranslations();

  return (
    <FormButtonsSection
      align="right"
      onCancel={onCancel}
      cancelLabel={t('TOOL_EDIT_MODAL.CANCEL')}
      submitLabel={t('TRANSACTION_MODAL.CONFIRM')}
      submitDisabled={
        isSubmitting || !lots.some((lot): boolean => lot.id === lotId)
      }
    />
  );
}
