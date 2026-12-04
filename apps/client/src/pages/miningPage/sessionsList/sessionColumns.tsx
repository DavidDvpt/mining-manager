import type { DataListColumn } from '@em-app/ui';
import { TranslationKey } from '@/i18n/types';
import { formatPercentageValue, formatRoundedDecimalValue } from '@/shared';

import styles from './mining-sessions-list.module.scss';
import { MiningSessionRow } from '@/shared/types/sessions';

/** Build session columns and colour the footer profit and return indicators. */
export const sessionMiningColumns = (
  t: (v: TranslationKey) => string,
  total: MiningSessionRow,
): DataListColumn<MiningSessionRow>[] => {
  /** Translate a boolean equipment indicator. */
  const yesNo = (value: boolean) =>
    t(value ? 'MINING.SESSION_TABLE.YES' : 'MINING.SESSION_TABLE.NO');

  const columns: DataListColumn<MiningSessionRow>[] = [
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
    ).map(([key, label, value]): DataListColumn<MiningSessionRow> => ({
      key,
      label: t(`MINING.SESSION_TABLE.${label}`),
      flex: '1 0 7rem',
      align: 'right',
      render: (row) => formatRoundedDecimalValue(value(row)),
    })),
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

  return columns.map((column): DataListColumn<MiningSessionRow> => ({
    ...column,
    footer: (): import('react').ReactNode => column.render?.(total) ?? null,
    footerCellClassName: footerClassName(column.key),
  }));
};
