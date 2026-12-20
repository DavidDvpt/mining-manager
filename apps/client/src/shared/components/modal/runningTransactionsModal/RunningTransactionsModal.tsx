import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DataList, Modal } from '@em-app/ui';
import { createDataListHeader, createDataListRows } from '@/shared/utils';
import {
  getGetApiV1TransactionRunningQueryKey,
  useGetApiV1TransactionRunning,
  usePatchApiV1TransactionSessionIdStatus,
} from '@/api/generated/miningManagerAPI';
import type { UpdateTransactionStatusRequestStatus } from '@/api/generated/model';
import { getIntlLocale } from '@/i18n/locale';
import { useTranslations } from '@/i18n/useTranslations';
import styles from './running-transactions-modal.module.scss';
import {
  createRunningTransactionColumns,
  toRunningTransactionRow,
  type RunningTransactionRow,
} from './RunningTransactionRow';

type RunningTransactionsModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Display running transactions through the shared generic DataList. */
export function RunningTransactionsModal({
  open,
  onOpenChange,
}: RunningTransactionsModalProps): import('react').JSX.Element {
  const { t, locale } = useTranslations();

  const queryClient = useQueryClient();

  const queryKey = useMemo(() => getGetApiV1TransactionRunningQueryKey(), []);

  const transactions = useGetApiV1TransactionRunning({
    query: {
      enabled: open,
      queryKey,
    },
  });
  const { mutateAsync } = usePatchApiV1TransactionSessionIdStatus();

  const rows = useMemo(
    (): RunningTransactionRow[] =>
      (transactions.data ?? []).map(toRunningTransactionRow),
    [transactions.data],
  );

  /** Update a running transaction and invalidate its list query. */
  const handleStatusChange = useCallback(
    async (
      row: RunningTransactionRow,
      status: UpdateTransactionStatusRequestStatus,
    ): Promise<void> => {
      if (status === row.status) return;
      await mutateAsync({
        sessionId: row.sessionId,
        data: { status },
      });
      await queryClient.invalidateQueries({ queryKey });
    },
    [mutateAsync, queryClient, queryKey],
  );

  const columns = useMemo(
    () =>
      createRunningTransactionColumns(
        t,
        getIntlLocale(locale),
        (row, status): void => {
          void handleStatusChange(row, status);
        },
      ),
    [t, locale, handleStatusChange],
  );

  const tools = useMemo(
    () => rows.filter(({ kind }): boolean => kind === 'tool'),
    [rows],
  );
  const resources = useMemo(
    () => rows.filter(({ kind }): boolean => kind === 'resource'),
    [rows],
  );

  const toolRows = useMemo(
    () => [
      createDataListHeader(columns),
      ...createDataListRows(tools, columns, (row) => row.id),
    ],
    [columns, tools],
  );

  const resourceRows = useMemo(
    () => [
      createDataListHeader(columns),
      ...createDataListRows(resources, columns, (row) => row.id),
    ],
    [columns, resources],
  );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t('RUNNING_TRANSACTIONS_MODAL.TITLE')}
      className={styles.modal}
    >
      <div className={styles.content}>
        {tools.length && (
          <section>
            <h2>{t('RUNNING_TRANSACTIONS_MODAL.TOOLS')}</h2>
            <DataList
              listClassName={styles.dataList}
              rows={toolRows}
              isLoading={transactions.isLoading}
              isError={transactions.isError}
              loadingMessage={t('RUNNING_TRANSACTIONS_MODAL.LOADING')}
              errorMessage={t('RUNNING_TRANSACTIONS_MODAL.ERROR')}
              emptyMessage={t('RUNNING_TRANSACTIONS_MODAL.EMPTY')}
            />
          </section>
        )}
        {resources.length && (
          <section>
            <h2>{t('RUNNING_TRANSACTIONS_MODAL.RESOURCES')}</h2>
            <DataList
              listClassName={styles.dataList}
              rows={resourceRows}
              isLoading={transactions.isLoading}
              isError={transactions.isError}
              loadingMessage={t('RUNNING_TRANSACTIONS_MODAL.LOADING')}
              errorMessage={t('RUNNING_TRANSACTIONS_MODAL.ERROR')}
              emptyMessage={t('RUNNING_TRANSACTIONS_MODAL.EMPTY')}
            />
          </section>
        )}
      </div>
    </Modal>
  );
}

export default RunningTransactionsModal;
