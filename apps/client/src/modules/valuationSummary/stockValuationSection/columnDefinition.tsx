import type { MaterialCategoryValuationResponse } from '@/api/generated/model';
import { formatFixedDecimalValue } from '@/shared/utils';
import type { TranslationKey } from '@/i18n/types';
import type { DataListColumnDefinition } from '@/shared/types';

export function stockValuationColumns(
  t: (key: TranslationKey) => string,
): DataListColumnDefinition<MaterialCategoryValuationResponse>[] {
  return [
    {
      key: 'name',
      label: t('VALUATION_SUMMARY.LABEL'),
      flex: '1 1 0',
      accessor: 'name',
    },
    {
      key: 'quantity',
      label: t('VALUATION_SUMMARY.QUANTITY'),
      align: 'right',
      accessor: 'quantity',
    },
    {
      key: 'tt',
      label: t('VALUATION_SUMMARY.AMOUNT'),
      align: 'right',
      render: (row) => formatFixedDecimalValue(row.tt),
    },
  ];
}
