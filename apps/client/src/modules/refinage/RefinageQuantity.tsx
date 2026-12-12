import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { InputRHF } from '@em-app/form-rhf';
import { useTranslations } from '@/i18n/useTranslations';
import type { RefinageValues } from '@/shared/types/refinage';
import styles from './refinage-modal.module.scss';

/** Keep the requested quantity synchronized with the selected recipe maximum. */
export function RefinageQuantity({
  max,
}: {
  max: (recipeId: string) => number;
}): import('react').JSX.Element {
  const { t } = useTranslations();
  const { setValue } = useFormContext<RefinageValues>();

  const recipeId = useWatch<RefinageValues>({ name: 'recipeId' });

  const maximum = max(String(recipeId ?? ''));

  useEffect(() => {
    if (maximum > 0) setValue('quantity', maximum);
  }, [maximum, setValue]);

  return (
    <InputRHF
      name="quantity"
      containerClassName={styles.quantity}
      label={t('MINING.REFINAGE_QUANTITY')}
      type="number"
      min={1}
      max={maximum || undefined}
    />
  );
}
