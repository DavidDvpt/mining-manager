import { useId, useMemo } from 'react';
import type { ValuationProfitSummaryResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { Section } from '@/shared/components';
import {
  createDataListHeader,
  createDataListRows,
  createDataListFooter,
  formatFixedDecimalValue,
} from '@/shared/utils';
import type { DataListColumnDefinition } from '@/shared/types';
import { DataList } from '@em-app/ui';
import styles from './valuation-summary.module.scss';

type ProfitSectionProps = {
  profits: ValuationProfitSummaryResponse | undefined;
  isLoading: boolean;
  isError: boolean;
};

type ProfitRow = { label: string; value: string };

export function ProfitSection({
  profits,
  isLoading,
  isError,
}: ProfitSectionProps): import('react').JSX.Element {
  const { t } = useTranslations();

  const headingId = useId();

  const profitRows = useMemo<ProfitRow[]>(
    () =>
      profits
        ? [
            { label: t('VALUATION_SUMMARY.TRADE'), value: profits.trade },
            { label: t('VALUATION_SUMMARY.MINING'), value: profits.mining },
            { label: t('VALUATION_SUMMARY.RUNNING'), value: profits.running },
            { label: t('VALUATION_SUMMARY.RETURNED'), value: profits.returned },
            { label: t('VALUATION_SUMMARY.REFINAGE'), value: profits.refinage },
          ]
        : [],
    [profits, t],
  );

  const columns = useMemo<DataListColumnDefinition<ProfitRow>[]>(
    () => [
      {
        key: 'label',
        label: t('VALUATION_SUMMARY.ACTIVITY'),
        accessor: 'label',
      },
      {
        key: 'value',
        label: 'TTC',
        align: 'right',
        render: (row) => formatFixedDecimalValue(row.value),
      },
    ],
    [t],
  );

  const rows = useMemo(
    () => [
      createDataListHeader(columns),
      ...createDataListRows(profitRows, columns, (row) => row.label),
      ...(profits && !isLoading && !isError
        ? [
            createDataListFooter(columns, {
              label: <strong>{t('VALUATION_SUMMARY.TOTAL')}</strong>,
              value: (
                <strong>{formatFixedDecimalValue(profits.total)}</strong>
              ),
            }),
          ]
        : []),
    ],
    [columns, profitRows, profits, isLoading, isError, t],
  );

  return (
    <Section aria-labelledby={headingId}>
      <h2 id={headingId}>{t('VALUATION_SUMMARY.PROFITS')}</h2>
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
