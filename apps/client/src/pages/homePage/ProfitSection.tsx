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
  const rows: ProfitRow[] = profits
    ? [
        { label: t('HOME_BILAN.TRADE'), value: profits.trade },
        { label: t('HOME_BILAN.MINING'), value: profits.mining },
        { label: t('HOME_BILAN.RUNNING'), value: profits.running },
        { label: t('HOME_BILAN.RETURNED'), value: profits.returned },
        { label: t('HOME_BILAN.REFINAGE'), value: profits.refinage },
      ]
    : [];
  const columns: DataListColumn<ProfitRow>[] = [
    {
      key: 'label',
      label: t('HOME_BILAN.ACTIVITY'),
      accessor: 'label',
      footer: <strong>{t('HOME_BILAN.TOTAL')}</strong>,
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
    <Section aria-labelledby="home-profits-title">
      <h2 id="home-profits-title">{t('HOME_BILAN.PROFITS')}</h2>
      <DataList
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.label}
        isLoading={isLoading}
        isError={isError}
        showFooter={!!profits && !isLoading && !isError}
        loadingMessage={t('HOME_BILAN.LOADING')}
        errorMessage={t('HOME_BILAN.ERROR')}
        emptyMessage={t('HOME_BILAN.EMPTY')}
        grow={false}
      />
    </Section>
  );
}
