import { useId } from 'react';
import type { MaterialCategoryValuationResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { Section } from '@/shared/components';
import { addDecimal } from '@/shared/utils';
import { DataList } from '@em-app/ui';
import { stockValuationColumns } from './columnDefinition';

type StockValuationSectionProps = {
  stock: MaterialCategoryValuationResponse[];
  isLoading: boolean;
  isError: boolean;
};

export function StockValuationSection({
  stock,
  isLoading,
  isError,
}: StockValuationSectionProps): import('react').JSX.Element {
  const { t } = useTranslations();

  const headingId = useId();

  const visibleStock = stock.filter((category) => Number(category.tt) !== 0);
  const totalStock = visibleStock.reduce(
    (total, category) => addDecimal(total, category.tt),
    '0',
  );
  const totalQuantity = visibleStock.reduce(
    (total, category) => total + category.quantity,
    0,
  );

  return (
    <Section aria-labelledby={headingId}>
      <h2 id={headingId}>{t('VALUATION_SUMMARY.STOCK')}</h2>
      <DataList
        columns={stockValuationColumns(t, totalQuantity, totalStock)}
        rows={visibleStock}
        getRowKey={(row) => row.id}
        isLoading={isLoading}
        isError={isError}
        showFooter={!isLoading && !isError}
        loadingMessage={t('VALUATION_SUMMARY.LOADING')}
        errorMessage={t('VALUATION_SUMMARY.ERROR')}
        emptyMessage={t('VALUATION_SUMMARY.EMPTY')}
        grow={false}
      />
    </Section>
  );
}
