import { useWatch } from 'react-hook-form';
import { formatPercentageValue } from '@/shared/utils';
import type { TransactionAction } from '@/shared/types/modal';
import type { TransactionFormValues } from './types';
import { useTranslations } from '@/i18n/useTranslations';
import { TransactionPricing } from './transactionPricing';
import styles from './transaction-modal.module.scss';

type TransactionSummaryProps = {
  stackable: boolean;
  action: TransactionAction;
};

/** Render the live gross and net percentages using the existing pricing rules. */
export function TransactionSummary({
  stackable,
  action,
}: TransactionSummaryProps): import('react').JSX.Element {
  const values = useWatch<TransactionFormValues>();
  const { t } = useTranslations();
  const summary = TransactionPricing.summarize(
    {
      quantity: values.quantity ?? 1,
      tt: values.tt ?? 0,
      fee: values.fee ?? 0,
      ttc: values.ttc ?? 0,
    },
    action,
    stackable,
    values.purchase_quantity ?? 1,
  );

  return (
    <div className={styles.summary} aria-live="polite">
      <div>
        <span>{t('TRANSACTION_MODAL.GROSS')}:</span>
        <span className={styles.value}>
          {formatPercentageValue(summary.gross)}%
        </span>
      </div>
      <div>
        <span>{t('TRANSACTION_MODAL.NET')}:</span>
        <span className={styles.value}>
          {formatPercentageValue(summary.net)}%
        </span>
      </div>
    </div>
  );
}

export default TransactionSummary;
