import { createDataListRow } from '@/shared/utils';
import type { DataListColumnDefinition } from '@/shared/types';
import { TranslationKey } from '@/i18n/types';
import { formatPercentageValue, formatRoundedDecimalValue } from '@/shared';

import styles from './mining-sessions-list.module.scss';
import { MiningSessionRow } from '@/shared/types/sessions';

/** Build session columns and colour the footer profit and return indicators. */
export const sessionMiningColumns = (
  t: (v: TranslationKey) => string,
): DataListColumnDefinition<MiningSessionRow>[] => {
  /** Translate a boolean equipment indicator. */
  const yesNo = (value: boolean) =>
    t(value ? 'MINING.SESSION_TABLE.YES' : 'MINING.SESSION_TABLE.NO');

  const columns: DataListColumnDefinition<MiningSessionRow>[] = [
    {
      key: 'finder',
      label: t('MINING.SESSION_TABLE.FINDER'),
      flex: '1 0 12rem',
      render: (row) =>
        row.session ? (
          <>
            {row.session.finderName ?? '—'}
            {row.session.endedAt === null && (
              <small> ({t('MINING.SESSION_TABLE.CURRENT')})</small>
            )}
          </>
        ) : (
          t('MINING.SESSION_TABLE.TOTAL')
        ),
    },
    {
      key: 'amp',
      label: t('MINING.SESSION_TABLE.AMP'),
      flex: '0 0 5rem',
      render: (row) => (row.session ? yesNo(row.session.amplifier) : ''),
    },
    {
      key: 'enhancer',
      label: t('MINING.SESSION_TABLE.ENHANCER'),
      flex: '0 0 8rem',
      render: (row) => (row.session ? yesNo(row.session.finderEnhancer) : ''),
    },
    {
      key: 'clicks',
      label: t('MINING.SESSION_TABLE.CLICKS'),
      flex: '0 0 5rem',
      align: 'right',
      render: (row) => row.session?.clics ?? '',
    },
    ...(
      [
        ['costTt', 'COST_TT', (row: MiningSessionRow) => row.costTt],
        ['costTtc', 'COST_TTC', (row: MiningSessionRow) => row.costTtc],
        ['gainTt', 'GAIN_TT', (row: MiningSessionRow) => row.gainTt],
        ['gainTtc', 'GAIN_TTC', (row: MiningSessionRow) => row.gainTtc],
        [
          'profitTt',
          'PROFIT_TT',
          (row: MiningSessionRow) => row.gainTt - row.costTt,
        ],
        [
          'profitTtc',
          'PROFIT_TTC',
          (row: MiningSessionRow) => row.gainTtc - row.costTtc,
        ],
      ] as const
    ).map(
      ([key, label, value]): DataListColumnDefinition<MiningSessionRow> => ({
        key,
        label: t(`MINING.SESSION_TABLE.${label}`),
        flex: '1 0 7rem',
        align: 'right',
        render: (row) => formatRoundedDecimalValue(value(row)),
      }),
    ),
    {
      key: 'return',
      label: t('MINING.SESSION_TABLE.RETURN'),
      flex: '0 0 7rem',
      align: 'right',
      render: (row) =>
        row.costTt
          ? `${formatPercentageValue((row.gainTt / row.costTt) * 100)}%`
          : '—',
    },
  ];

  return columns;
};

export function sessionMiningFooter(
  columns: DataListColumnDefinition<MiningSessionRow>[],
  total: MiningSessionRow,
) {
  /** Choose a footer cell colour for profits and returns, leaving other totals neutral. */
  function footerClassName(key: string): string | undefined {
    const value =
      key === 'profitTt'
        ? total.gainTt - total.costTt
        : key === 'profitTtc'
          ? total.gainTtc - total.costTtc
          : key === 'return' && total.costTt
            ? total.gainTt / total.costTt - 1
            : null;
    return value === null
      ? undefined
      : value < 0
        ? styles.totalNegative
        : styles.totalPositive;
  }

  const footer = createDataListRow(total, columns, 'footer', styles.total);
  return {
    ...footer,
    type: 'footer' as const,
    cells: footer.cells.map((cell) => ({
      ...cell,
      cellClassName: footerClassName(cell.key),
    })),
  };
}
