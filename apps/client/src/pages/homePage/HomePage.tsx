import { useGetApiV1ValuationsSummary } from '@/api/generated/miningManagerAPI';
import { useTranslations } from '@/i18n/useTranslations';
import {
  ProfitSection,
  StockValuationSection,
} from '@/modules/valuationSummary';
import { Panel } from '@/shared/components';
import { Button } from '@em-app/ui';
import { useRunningTransactions } from '@/modules/runningTransactions';
import styles from './home-page.module.scss';

/** Render the authenticated stock and profit dashboard. */
export function HomePage(): import('react').JSX.Element {
  const { t } = useTranslations();

  const { openRunningTransactions } = useRunningTransactions();

  const bilan = useGetApiV1ValuationsSummary();

  return (
    <Panel className={styles.page}>
      <h1>{t('APP.TITLE')}</h1>
      <Button
        type="button"
        onClick={openRunningTransactions}
        aria-haspopup="dialog"
      >
        {t('RUNNING_TRANSACTIONS_MODAL.TITLE')}
      </Button>
      <div className={styles.sections}>
        <StockValuationSection
          stock={bilan.data?.stock ?? []}
          isLoading={bilan.isPending}
          isError={bilan.isError}
        />
        <ProfitSection
          profits={bilan.data?.profits}
          isLoading={bilan.isPending}
          isError={bilan.isError}
        />
      </div>
    </Panel>
  );
}

export default HomePage;
