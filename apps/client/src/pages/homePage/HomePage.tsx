import { useGetApiV1ValuationsSummary } from '@/api/generated/miningManagerAPI';
import { Panel } from '@/shared/components';
import { useTranslations } from '@/i18n/useTranslations';
import { ProfitSection } from './ProfitSection';
import { StockValueSection } from './StockValueSection';
import styles from './home-page.module.scss';

/** Render the authenticated stock and profit dashboard. */
export function HomePage(): import('react').JSX.Element {
  const { t } = useTranslations();
  const bilan = useGetApiV1ValuationsSummary();

  return (
    <Panel className={styles.page}>
      <h1>{t('APP.TITLE')}</h1>
      <div className={styles.sections}>
        <StockValueSection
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
