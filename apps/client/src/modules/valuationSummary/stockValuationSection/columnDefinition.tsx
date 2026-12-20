import type { MaterialCategoryValuationResponse } from '@/api/generated/model';
import { formatDecimalValue, formatRoundedDecimalValue } from '@/shared';
import type { TranslationKey } from '@/i18n/types';
import type { DataListColumn } from '@em-app/ui';

export function stockValuationColumns(
  t: (key: TranslationKey) => string,
  quantity: number,
  value: string,
): DataListColumn<MaterialCategoryValuationResponse>[] {
  return [
    {
      key: 'name',
      label: t('VALUATION_SUMMARY.LABEL'),
      flex: '1 1 0',
      accessor: 'name',
      footer: <strong>{t('VALUATION_SUMMARY.TOTAL')}</strong>,
    },
    {
      key: 'quantity',
      label: t('VALUATION_SUMMARY.QUANTITY'),
      align: 'right',
      accessor: 'quantity',
      footer: <strong>{quantity}</strong>,
    },
    {
      key: 'tt',
      label: t('VALUATION_SUMMARY.AMOUNT'),
      align: 'right',
      render: (row) =>
        formatDecimalValue(formatRoundedDecimalValue(Number(row.tt), 2)),
      footer: (
        <strong>
          {formatDecimalValue(formatRoundedDecimalValue(Number(value), 2))}
        </strong>
      ),
    },
  ];
}
