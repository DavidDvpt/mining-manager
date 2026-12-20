import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1EnhancersStockQueryKey,
  getGetApiV1ExcavatorsStockQueryKey,
  getGetApiV1FinderAmplifiersStockQueryKey,
  getGetApiV1FindersStockQueryKey,
  getGetApiV1LotsItemIdQueryKey,
  getGetApiV1LotsItemItemIdStockQueryKey,
  getGetApiV1LotsUnstackableItemItemIdQueryKey,
  getGetApiV1RefinersStockQueryKey,
  getGetApiV1StorageMaterialMaterialIdStockQueryKey,
  getGetApiV1StorageMaterialStockQueryKey,
  getGetApiV1TransactionRunningQueryKey,
  useGetApiV1TransactionRunning,
  usePatchApiV1TransactionSessionIdStatus,
} from '@/api/generated/miningManagerAPI';
import type { UpdateTransactionStatusRequestStatus } from '@/api/generated/model';
import { getIntlLocale } from '@/i18n/locale';
import { useTranslations } from '@/i18n/useTranslations';
import { DataList } from '@em-app/ui';
import { Panel, Section } from '@/shared/components';
import {
  addDecimal,
  formatDecimalValue,
  createDataListHeader,
  createDataListRows,
  createDataListFooter,
} from '@/shared/utils';
import type { DataListColumnDefinition } from '@/shared/types';
import {
  createRunningTransactionColumns,
  toRunningTransactionRow,
  type RunningTransactionRow,
} from '@/shared/components/modal/runningTransactionsModal/RunningTransactionRow';
import styles from './running-transactions-page.module.scss';

/** Show running sales and refresh inventory after a successful status change. */
export default function RunningTransactionsPage(): import('react').JSX.Element {
  const { t, locale } = useTranslations();
  const queryClient = useQueryClient();
  const transactions = useGetApiV1TransactionRunning();
  const updateStatus = usePatchApiV1TransactionSessionIdStatus();

  const [pendingId, setPendingId] = useState<string | null>(null);

  const [updateError, setUpdateError] = useState(false);

  const transactionRows = useMemo(
    () => (transactions.data ?? []).map(toRunningTransactionRow),
    [transactions.data],
  );

  const totals = useMemo(
    () =>
      transactionRows.reduce(
        (sum, row) => ({
          tt: addDecimal(sum.tt, String(row.tt)),
          ttc: addDecimal(sum.ttc, String(row.ttc)),
        }),
        { tt: '0', ttc: '0' },
      ),
    [transactionRows],
  );

  /** Persist a new status, then refresh the running list and all affected inventory caches. */
  const handleStatusChange = useCallback(
    async (
      row: RunningTransactionRow,
      status: UpdateTransactionStatusRequestStatus,
    ): Promise<void> => {
      if (status === row.status || pendingId !== null) return;
      setPendingId(row.id);
      setUpdateError(false);
      try {
        await updateStatus.mutateAsync({
          sessionId: row.sessionId,
          data: { status },
        });
        await Promise.all(
          [
            getGetApiV1TransactionRunningQueryKey(),
            getGetApiV1LotsItemIdQueryKey(row.item.id),
            getGetApiV1LotsItemItemIdStockQueryKey(row.item.id),
            getGetApiV1LotsUnstackableItemItemIdQueryKey(row.item.id),
            getGetApiV1StorageMaterialStockQueryKey(),
            getGetApiV1StorageMaterialMaterialIdStockQueryKey(row.item.id),
            getGetApiV1FindersStockQueryKey(),
            getGetApiV1ExcavatorsStockQueryKey(),
            getGetApiV1RefinersStockQueryKey(),
            getGetApiV1FinderAmplifiersStockQueryKey(),
            getGetApiV1EnhancersStockQueryKey(),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
      } catch {
        setUpdateError(true);
      } finally {
        setPendingId(null);
      }
    },
    [pendingId, queryClient, updateStatus],
  );

  const columns = useMemo<DataListColumnDefinition<RunningTransactionRow>[]>(
    () =>
      createRunningTransactionColumns(
        t,
        getIntlLocale(locale),
        (row, status) => {
          void handleStatusChange(row, status);
        },
      ).map((column) => {
        return column.key === 'status'
          ? { ...column, selectDisabled: () => pendingId !== null }
          : column;
      }),
    [t, locale, handleStatusChange, pendingId],
  );

  const rows = useMemo(
    () => [
      createDataListHeader(columns),
      ...createDataListRows(
        transactionRows,
        columns,
        (row) => row.id,
        () => styles.row,
      ),
      ...(!transactions.isLoading && !transactions.isError
        ? [
            createDataListFooter(
              columns,
              {
                tt: formatDecimalValue(totals.tt),
                ttc: <strong>{formatDecimalValue(totals.ttc)}</strong>,
              },
              styles.footerRow,
            ),
          ]
        : []),
    ],
    [
      columns,
      transactionRows,
      transactions.isLoading,
      transactions.isError,
      totals,
    ],
  );

  return (
    <Panel className={styles.page}>
      <Section className={styles.content}>
        <h1>{t('RUNNING_TRANSACTIONS_MODAL.TITLE')}</h1>
        {updateError && (
          <p role="alert">{t('RUNNING_TRANSACTIONS_MODAL.ERROR')}</p>
        )}
        <div className={styles.list}>
          <DataList
            listClassName={styles.dataList}
            rows={rows}
            isLoading={transactions.isLoading}
            isError={transactions.isError}
            loadingMessage={t('RUNNING_TRANSACTIONS_MODAL.LOADING')}
            errorMessage={t('RUNNING_TRANSACTIONS_MODAL.ERROR')}
            emptyMessage={t('RUNNING_TRANSACTIONS_MODAL.EMPTY')}
          />
        </div>
      </Section>
    </Panel>
  );
}
