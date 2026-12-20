import { useId } from 'react';
import type { ValuationProfitSummaryResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { Section } from '@/shared/components';
import { formatDecimalValue, formatRoundedDecimalValue } from '@/shared/utils';
import { DataList, type DataListColumn } from '@em-app/ui';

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

  const rows: ProfitRow[] = profits
    ? [
        { label: t('VALUATION_SUMMARY.TRADE'), value: profits.trade },
        { label: t('VALUATION_SUMMARY.MINING'), value: profits.mining },
        { label: t('VALUATION_SUMMARY.RUNNING'), value: profits.running },
        { label: t('VALUATION_SUMMARY.RETURNED'), value: profits.returned },
        { label: t('VALUATION_SUMMARY.REFINAGE'), value: profits.refinage },
      ]
    : [];
  const columns: DataListColumn<ProfitRow>[] = [
    {
      key: 'label',
      label: t('VALUATION_SUMMARY.ACTIVITY'),
      accessor: 'label',
      footer: <strong>{t('VALUATION_SUMMARY.TOTAL')}</strong>,
    },
    {
      key: 'value',
      label: 'TTC (PED)',
      align: 'right',
      render: (row) =>
        formatDecimalValue(formatRoundedDecimalValue(Number(row.value), 2)),
      footer: (
        <strong>
          {formatDecimalValue(
            profits
              ? formatRoundedDecimalValue(Number(profits.total), 2)
              : undefined,
          )}
        </strong>
      ),
    },
  ];

  return (
    <Section aria-labelledby={headingId}>
      <h2 id={headingId}>{t('VALUATION_SUMMARY.PROFITS')}</h2>
      <DataList
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.label}
        isLoading={isLoading}
        isError={isError}
        showFooter={!!profits && !isLoading && !isError}
        loadingMessage={t('VALUATION_SUMMARY.LOADING')}
        errorMessage={t('VALUATION_SUMMARY.ERROR')}
        emptyMessage={t('VALUATION_SUMMARY.EMPTY')}
        grow={false}
      />
    </Section>
  );
}
