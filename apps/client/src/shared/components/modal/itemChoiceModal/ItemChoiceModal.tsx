import { z } from 'zod';
import { ModalForm, RadioRHF, RadioRHFItem } from '@em-app/form-rhf';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { getItemImageUrl } from '@/config/images';
import { formatDecimalValue } from '@/shared/utils';
import { useTranslations } from '@/i18n/useTranslations';
import type { ChoiceValues, ItemChoiceModalProps } from '@/shared/types/modal';
import { isAvailableTransactionLot } from '../transactionModal/transactionModal.utils';
import { ChoiceButtons } from './ChoiceButtons';
import styles from './item-choice-modal.module.scss';

/** Select exactly one owned instance; submit only its ID after validating current availability. */
export function ItemChoiceModal({
  item,
  lots,
  onCancel,
  onConfirm,
}: ItemChoiceModalProps): import('react').JSX.Element {
  const { t } = useTranslations();
  const availableLots = lots.filter((lot): boolean =>
    isAvailableTransactionLot(lot, item.id),
  );
  const schema = z.object({
    lotId: z
      .string()
      .min(1)
      .refine((id): boolean =>
        availableLots.some((lot): boolean => lot.id === id),
      ),
  });
  return (
    <ModalForm<ChoiceValues>
      open
      onOpenChange={(nextOpen): void => {
        if (!nextOpen) onCancel();
      }}
      title={t('TRANSACTION_MODAL.CHOOSE_INSTANCE')}
      schema={schema}
      defaultValues={{ lotId: '' }}
      onSubmit={({ lotId }): void => onConfirm(lotId)}
      actions={<ChoiceButtons lots={availableLots} onCancel={onCancel} />}
      submitLabel={t('TRANSACTION_MODAL.CONFIRM')}
    >
      {availableLots.length === 0 ? (
        <p role="alert">{t('TRANSACTION_MODAL.UNAVAILABLE')}</p>
      ) : null}
      <RadioRHF
        name="lotId"
        className={styles.list}
        aria-label={t('TRANSACTION_MODAL.CHOOSE_INSTANCE')}
      >
        {availableLots.map((lot): import('react').JSX.Element => {
          const purchaseMarkup =
            lot.purchaseMarkupPercent != null
              ? ` · ${formatDecimalValue(lot.purchaseMarkupPercent)} %`
              : lot.purchaseMarkupPed != null
                ? ` + ${formatDecimalValue(lot.purchaseMarkupPed)} PED`
                : '';

          return (
            <RadioRHFItem
              key={lot.id}
              value={lot.id}
              className={styles.row}
              card
            >
              <EntropiaImage
                url={getItemImageUrl(lot.item.imgId)}
                alt={lot.item.name}
                size="small"
              />
              <span>
                {lot.item.name}
                {lot.tier !== null ? ` · T${lot.tier}` : ''}
              </span>
              <span>
                TT: {formatDecimalValue(lot.tt)}
                {purchaseMarkup}
              </span>
            </RadioRHFItem>
          );
        })}
      </RadioRHF>
    </ModalForm>
  );
}
