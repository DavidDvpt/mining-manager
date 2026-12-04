import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DataList } from '@em-app/ui';
import type { DataListColumn } from '@em-app/ui';
import { Modal } from '@/shared/components/modal';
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
  const transactions = useGetApiV1TransactionRunning({
    query: {
      enabled: open,
      queryKey: getGetApiV1TransactionRunningQueryKey(),
    },
  });
  const updateStatus = usePatchApiV1TransactionSessionIdStatus();
  const rows = useMemo(
    (): RunningTransactionRow[] =>
      (transactions.data ?? []).map(toRunningTransactionRow),
    [transactions.data],
  );
  const queryKey = getGetApiV1TransactionRunningQueryKey();

  /** Update a running transaction and invalidate its list query. */
  const handleStatusChange = async (
    row: RunningTransactionRow,
    status: UpdateTransactionStatusRequestStatus,
  ): Promise<void> => {
    if (status === row.status) return;
    await updateStatus.mutateAsync({
      sessionId: row.sessionId,
      data: { status },
    });
    await queryClient.invalidateQueries({ queryKey });
  };

  const columns = useMemo(
    (): DataListColumn<RunningTransactionRow>[] =>
      createRunningTransactionColumns(
        t,
        getIntlLocale(locale),
        (row, status): void => {
          void handleStatusChange(row, status);
        },
      ),
    [t, locale],
  );
  const tools = rows.filter(({ kind }): boolean => kind === 'tool');
  const resources = rows.filter(({ kind }): boolean => kind === 'resource');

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
              columns={columns}
              rows={tools}
              getRowKey={(row): string => row.id}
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
              columns={columns}
              rows={resources}
              getRowKey={(row): string => row.id}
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
