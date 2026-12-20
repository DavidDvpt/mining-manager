import type { MaterialCategoryValuationResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { Section } from '@/shared/components';
import {
  addDecimal,
  formatDecimalValue,
  formatRoundedDecimalValue,
} from '@/shared/utils';
import { DataList, type DataListColumn } from '@em-app/ui';

type StockValueSectionProps = {
  stock: MaterialCategoryValuationResponse[];
  isLoading: boolean;
  isError: boolean;
};

export function StockValueSection({
  stock,
  isLoading,
  isError,
}: StockValueSectionProps): import('react').JSX.Element {

  const { t } = useTranslations();

  const visibleStock = stock.filter((category) => Number(category.tt) !== 0);
  const totalStock = stock.reduce(
    (total, category) => addDecimal(total, category.tt),
    '0',
  );

  const columns: DataListColumn<MaterialCategoryValuationResponse>[] = [
    {
      key: 'name',
      label: t('HOME_BILAN.CATEGORY'),
      accessor: 'name',
      footer: <strong>{t('HOME_BILAN.TOTAL')}</strong>,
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
    <Section aria-labelledby="home-stock-title">
      <h2 id="home-stock-title">{t('HOME_BILAN.STOCK')}</h2>
      <DataList
        columns={columns}
        rows={visibleStock}
        getRowKey={(row) => row.id}
        isLoading={isLoading}
        isError={isError}
        showFooter={!isLoading && !isError}
        loadingMessage={t('HOME_BILAN.LOADING')}
        errorMessage={t('HOME_BILAN.ERROR')}
        emptyMessage={t('HOME_BILAN.EMPTY')}
        grow={false}
      />
    </Section>
  );
}
