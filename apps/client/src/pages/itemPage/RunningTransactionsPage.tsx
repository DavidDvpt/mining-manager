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
      ).map((column) =>
        column.key === 'status'
          ? { ...column, selectDisabled: () => pendingId !== null }
          : column,
      ),
    [t, locale, handleStatusChange, pendingId],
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
