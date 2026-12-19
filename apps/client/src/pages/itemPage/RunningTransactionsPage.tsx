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
import type { DataListColumn } from '@em-app/ui';
import { Panel, Section } from '@/shared/components';
import { addDecimal, formatDecimalValue } from '@/shared/utils';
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
  const rows = useMemo(
    () => (transactions.data ?? []).map(toRunningTransactionRow),
    [transactions.data],
  );

  const totals = rows.reduce(
    (sum, row) => ({
      tt: addDecimal(sum.tt, String(row.tt)),
      ttc: addDecimal(sum.ttc, String(row.ttc)),
    }),
    { tt: '0', ttc: '0' },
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

  const columns = useMemo<DataListColumn<RunningTransactionRow>[]>(
    () =>
      createRunningTransactionColumns(
        t,
        getIntlLocale(locale),
        (row, status) => {
          void handleStatusChange(row, status);
        },
      ).map((column) => {
        if (column.key === 'tt') {
          return { ...column, footer: formatDecimalValue(totals.tt) };
        }
        if (column.key === 'ttc') {
          return { ...column, footer: <strong>{formatDecimalValue(totals.ttc)}</strong> };
        }
        return column.key === 'status'
          ? { ...column, selectDisabled: () => pendingId !== null }
          : column;
      }),
    [t, locale, handleStatusChange, pendingId, totals.tt, totals.ttc],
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
            columns={columns}
            showFooter={!transactions.isLoading && !transactions.isError}
            footerRowClassName={styles.footerRow}
            rows={rows}
            getRowKey={(row): string => row.id}
            isLoading={transactions.isLoading}
            isError={transactions.isError}
            loadingMessage={t('RUNNING_TRANSACTIONS_MODAL.LOADING')}
            errorMessage={t('RUNNING_TRANSACTIONS_MODAL.ERROR')}
            emptyMessage={t('RUNNING_TRANSACTIONS_MODAL.EMPTY')}
            rowClassName={() => styles.row}
          />

        </div>
      </Section>
    </Panel>
  );
}
