import {
  useGetApiV1MiningSessionIdLines,
  useGetApiV1ValuationsMiningSessionIdLots,
} from '@/api/generated/miningManagerAPI';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import {
  formatPercentageValue,
  formatRoundedDecimalValue,
} from '@/shared/utils/numbers';
import { ClaimList } from './claim-tab/ClaimList';
import { sumEarningsByType, totalEarnings } from './sessionEarnings';

import styles from './mining-session-cockpit.module.scss';

/** Format a ratio as a percentage, or a dash when there is nothing to divide by. */
function formatShare(value: number, total: number): string {
  return total ? `${formatPercentageValue((value / total) * 100)}%` : '—';
}

/** Summarise the session's costs, earnings, result and claims that are still open. */
export function SummaryTab({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  const { t } = useTranslations();

  const lines = useGetApiV1MiningSessionIdLines(session.id);

  const valuations = useGetApiV1ValuationsMiningSessionIdLots(session.id);

  const searchLabels: Record<string, string> = {
    E: t('MINING.LOOT_ENMATTER'),
    O: t('MINING.LOOT_ORE'),
    T: t('MINING.LOOT_TREASURE'),
  };
  const searchesBoth =
    session.searchType.includes('E') && session.searchType.includes('O');

  const byType =
    lines.data && valuations.data
      ? sumEarningsByType(lines.data, valuations.data.lots)
      : null;
  const earned = byType && totalEarnings(byType);
  const columns = [
    { key: 'tt', cost: Number(session.cost.tt), earned: earned?.tt },
    { key: 'ttc', cost: Number(session.cost.ttc), earned: earned?.ttc },
  ];

  return (
    <>
      {(lines.isError || valuations.isError) && (
        <p role="alert">{t('MINING.LOOT_ERROR')}</p>
      )}
      <table className={`${styles.valuationTable} ${styles.summaryTable}`}>
        <tbody>
          <tr>
            <th scope="row">{t('MINING.SEARCH_TYPE')}</th>
            <td colSpan={2}>
              {[...session.searchType]
                .map((type) => searchLabels[type])
                .join(' / ')}
            </td>
          </tr>
          {searchesBoth && (
            <tr>
              <th scope="row">
                {searchLabels.E} / {searchLabels.O}
              </th>
              <td colSpan={2}>
                {byType && earned
                  ? `${formatShare(byType.enmatter.tt, earned.tt)} / ${formatShare(byType.ore.tt, earned.tt)}`
                  : '—'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <table className={`${styles.valuationTable} ${styles.summaryTable}`}>
        <thead>
          <tr>
            <td />
            <th scope="col">TT</th>
            <th scope="col">TTC</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t('MINING.VALUATION_COST')}</th>
            {columns.map(({ key, cost }) => (
              <td key={key}>{formatRoundedDecimalValue(cost)}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t('MINING.VALUATION_EARNED')}</th>
            {columns.map(({ key, earned }) => (
              <td key={key}>
                {earned === undefined ? '—' : formatRoundedDecimalValue(earned)}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t('MINING.SUMMARY_RESULT')}</th>
            {columns.map(({ key, cost, earned }) => (
              <td
                key={key}
                className={
                  earned === undefined || earned === cost
                    ? undefined
                    : earned > cost
                      ? styles.valuationPositive
                      : styles.valuationNegative
                }
              >
                {earned === undefined
                  ? '—'
                  : `${earned > cost ? '+' : ''}${formatRoundedDecimalValue(earned - cost)}`}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">{t('MINING.SUMMARY_RETURN')}</th>
            {columns.map(({ key, cost, earned }) => (
              <td key={key}>
                {earned === undefined ? '—' : formatShare(earned, cost)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <ClaimList key={session.id} sessionId={session.id} openOnly />
    </>
  );
}
