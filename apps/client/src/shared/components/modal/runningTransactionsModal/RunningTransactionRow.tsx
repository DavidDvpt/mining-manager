import type { RunningTransactionResponse } from '@/api/generated/model';
import type { DataListColumnDefinition } from '@/shared/types';
import {
  UpdateTransactionStatusRequestStatus as Status,
  type UpdateTransactionStatusRequestStatus,
} from '@/api/generated/model';
import { getItemImageUrl } from '@/config/images';
import type { TranslationKey } from '@/i18n/types';
import { EntropiaImage } from '@/shared/components/entropiaImage';
import { formatDecimalValue } from '@/shared/utils';
import styles from './running-transactions-modal.module.scss';
import { formatTransactionDate } from './runningTransactionsModal.utils';

export type RunningTransactionRow = RunningTransactionResponse & { id: string };
type Translate = (key: TranslationKey) => string;

/** Translation key for every status selectable on a running transaction. */
const STATUS_LABEL_KEYS: Record<
  UpdateTransactionStatusRequestStatus,
  TranslationKey
> = {
  RUNNING: 'RUNNING_TRANSACTIONS_MODAL.STATUS_RUNNING',
  SOLDED: 'RUNNING_TRANSACTIONS_MODAL.STATUS_SOLDED',
  RETURNED: 'RUNNING_TRANSACTIONS_MODAL.STATUS_RETURNED',
  CANCELLED: 'RUNNING_TRANSACTIONS_MODAL.STATUS_CANCELLED',
};

/** Convert the generated transaction response to the generic DataList row shape. */
export function toRunningTransactionRow(
  transaction: RunningTransactionResponse,
): RunningTransactionRow {
  return { ...transaction, id: transaction.sessionId };
}

/** Create the shared DataList columns for running transaction rows. */
export function createRunningTransactionColumns(
  t: Translate,
  locale: string,
  onStatusChange: (
    row: RunningTransactionRow,
    status: UpdateTransactionStatusRequestStatus,
  ) => void,
): DataListColumnDefinition<RunningTransactionRow>[] {
  const statusOptions = Object.values(Status).map((status) => ({
    label: t(STATUS_LABEL_KEYS[status]),
    value: status,
  }));

  return [
    {
      key: 'image',
      label: '',
      flex: '0 0 4rem',
      render: (row): import('react').JSX.Element => (
        <EntropiaImage
          url={getItemImageUrl(row.item.imgId)}
          alt={row.item.name}
          size="small"
        />
      ),
    },
    {
      key: 'name',
      label: t('RUNNING_TRANSACTIONS_MODAL.NAME'),
      flex: '1 1 14rem',
      render: (row): string => row.item.name,
    },
    {
      key: 'quantity',
      label: t('RUNNING_TRANSACTIONS_MODAL.QUANTITY'),
      flex: '0 1 6rem',
      align: 'right',
      render: (row): number => row.quantity,
    },
    {
      key: 'createdAt',
      label: t('RUNNING_TRANSACTIONS_MODAL.CREATED_AT'),
      flex: '0 1 8rem',
      render: (row): string => formatTransactionDate(row.createdAt, locale),
    },
    {
      key: 'tt',
      label: t('TRANSACTION_MODAL.TT'),
      flex: '0 1 6rem',
      align: 'right',
      render: (row): string => formatDecimalValue(row.tt),
    },
    {
      key: 'fee',
      label: t('TRANSACTION_MODAL.FEE'),
      flex: '0 1 6rem',
      align: 'right',
      render: (row): string => formatDecimalValue(row.fee),
    },
    {
      key: 'ttc',
      label: t('TRANSACTION_MODAL.TTC'),
      flex: '0 1 6rem',
      align: 'right',
      render: (row): string => formatDecimalValue(row.ttc),
    },
    {
      key: 'status',
      label: t('RUNNING_TRANSACTIONS_MODAL.STATUS'),
      kind: 'select',
      flex: '0 0 11rem',
      cellClassName: styles.statusCell,
      selectOptions: statusOptions,
      selectValue: (
        row,
      ): import('@/api/generated/model').RunningTransactionResponseStatus =>
        row.status,
      onSelectChange: (row, value): void =>
        onStatusChange(row, value as UpdateTransactionStatusRequestStatus),
    },
  ];
}
