import { useId } from 'react';
import type { MaterialCategoryValuationResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { Section } from '@/shared/components';
import {
  addDecimal,
  formatDecimalValue,
  formatRoundedDecimalValue,
} from '@/shared/utils';
import { DataList, type DataListColumn } from '@em-app/ui';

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
  const totalStock = stock.reduce(
    (total, category) => addDecimal(total, category.tt),
    '0',
  );

  const columns: DataListColumn<MaterialCategoryValuationResponse>[] = [
    {
      key: 'name',
      label: t('VALUATION_SUMMARY.CATEGORY'),
      accessor: 'name',
      footer: <strong>{t('VALUATION_SUMMARY.TOTAL')}</strong>,
    },
    {
      key: 'tt',
      label: 'TT (PED)',
      align: 'right',
      render: (row) =>
        formatDecimalValue(formatRoundedDecimalValue(Number(row.tt), 2)),
      footer: (
        <strong>
          {formatDecimalValue(formatRoundedDecimalValue(Number(totalStock), 2))}
        </strong>
      ),
    },
  ];

  return (
    <Section aria-labelledby={headingId}>
      <h2 id={headingId}>{t('VALUATION_SUMMARY.STOCK')}</h2>
      <DataList
        columns={columns}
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
