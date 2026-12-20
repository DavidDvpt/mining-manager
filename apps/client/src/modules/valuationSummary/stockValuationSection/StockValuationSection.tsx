import { useId, useMemo } from 'react';
import type { MaterialCategoryValuationResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { Section } from '@/shared/components';
import {
  addDecimal,
  createDataListHeader,
  createDataListRows,
  createDataListFooter,
  formatFixedDecimalValue,
} from '@/shared/utils';
import { DataList } from '@em-app/ui';
import { stockValuationColumns } from './columnDefinition';
import styles from '../valuation-summary.module.scss';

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

  const visibleStock = useMemo(
    () => stock.filter((category) => Number(category.tt) !== 0),
    [stock],
  );

  const totals = useMemo(
    () => ({
      stock: visibleStock.reduce(
        (total, category) => addDecimal(total, category.tt),
        '0',
      ),
      quantity: visibleStock.reduce(
        (total, category) => total + category.quantity,
        0,
      ),
    }),
    [visibleStock],
  );

  const columns = useMemo(() => stockValuationColumns(t), [t]);

  const rows = useMemo(
    () => [
      createDataListHeader(columns),
      ...createDataListRows(visibleStock, columns, (row) => row.id),
      ...(!isLoading && !isError
        ? [
            createDataListFooter(columns, {
              name: <strong>{t('VALUATION_SUMMARY.TOTAL')}</strong>,
              quantity: <strong>{totals.quantity}</strong>,
              tt: <strong>{formatFixedDecimalValue(totals.stock)}</strong>,
            }),
          ]
        : []),
    ],
    [columns, visibleStock, isLoading, isError, t, totals],
  );

  return (
    <Section aria-labelledby={headingId}>
      <h2 id={headingId}>{t('VALUATION_SUMMARY.STOCK')}</h2>
      <DataList
        listClassName={styles.dataList}
        rows={rows}
        isLoading={isLoading}
        isError={isError}
        loadingMessage={t('VALUATION_SUMMARY.LOADING')}
        errorMessage={t('VALUATION_SUMMARY.ERROR')}
        emptyMessage={t('VALUATION_SUMMARY.EMPTY')}
      />
    </Section>
  );
}
