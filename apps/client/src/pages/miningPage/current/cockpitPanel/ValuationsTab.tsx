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
import { classify, types } from '../lootPanel/classifyMaterial';
import styles from './mining-session-cockpit.module.scss';
import { useCallback, useMemo } from 'react';

/** Display session costs, produced resource valuations, and the requested TT balance. */
export function ValuationsTab({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  const { t } = useTranslations();
  const lines = useGetApiV1MiningSessionIdLines(session.id);
  const valuations = useGetApiV1ValuationsMiningSessionIdLots(session.id);

  const labels = {
    ore: t('MINING.LOOT_ORE'),
    enmatter: t('MINING.LOOT_ENMATTER'),
    treasure: t('MINING.LOOT_TREASURE'),
    others: t('MINING.LOOT_OTHERS'),
  };
  const groups = useMemo(() => {
    return types
      .map((type) => {
        const selected = (lines.data ?? []).filter(
          (line) => classify(line.materialType).type === type,
        );
        const tt = selected.reduce(
          (sum, line) => sum + Number(line.unitTt ?? 0) * (line.qty ?? 0),
          0,
        );
        const profit = (valuations.data?.lots ?? []).reduce(
          (sum, lot) =>
            sum +
            (selected.some((line) => line.id === lot.originLineId)
              ? Number(lot.generatedSellProfit)
              : 0),
          0,
        );
        return { type, present: selected.length > 0, tt, ttc: tt + profit };
      })
      .filter((group) => group.present);
  }, [lines.data, valuations.data?.lots]);

  const earnedTt = groups.reduce((sum, group) => sum + group.tt, 0);
  const earnedTtc = groups.reduce((sum, group) => sum + group.ttc, 0);
  const costTt = Number(session.cost.tt);
  const costTtc = Number(session.cost.ttc);
  const result = earnedTt - costTt;
  const resultTtc = earnedTtc - costTtc;

  const resultStyle = useCallback((value: number) => {
    return value > 0
      ? styles.valuationPositive
      : value < 0
        ? styles.valuationNegative
        : undefined;
  }, []);

  if (lines.isError || valuations.isError)
    return <p role="alert">{t('MINING.LOOT_ERROR')}</p>;
  if (lines.isPending || valuations.isPending)
    return <p role="status">{t('MINING.LOOT_LOADING')}</p>;

  return (
    <div className={styles.valuations}>
      <table className={styles.valuationTable}>
        <thead>
          <tr>
            <th scope="col">{t('MINING.VALUATION_TYPE')}</th>
            <th scope="col">TT</th>
            <th scope="col">TTC</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{t('MINING.VALUATION_COST')}</th>
            <td>{formatRoundedDecimalValue(costTt)}</td>
            <td>{formatRoundedDecimalValue(costTtc)}</td>
          </tr>
          <tr>
            <th scope="row">{t('MINING.VALUATION_EARNED')}</th>
            <td>{formatRoundedDecimalValue(earnedTt, 2)}</td>
            <td>{formatRoundedDecimalValue(earnedTtc, 2)}</td>
          </tr>
        </tbody>
      </table>
      <table className={styles.valuationTable}>
        <thead>
          <tr>
            <th scope="col">{t('MINING.VALUATION_TYPE')}</th>
            <th scope="col">TT</th>
            <th scope="col">TTC</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.type}>
              <th scope="row">
                {labels[group.type]}{' '}
                <small>
                  {earnedTt
                    ? `${formatPercentageValue((group.tt / earnedTt) * 100)}%`
                    : '—'}
                </small>
              </th>
              <td>{formatRoundedDecimalValue(group.tt, 5)}</td>
              <td>{formatRoundedDecimalValue(group.ttc, 5)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className={`${styles.valuationTable} ${styles.valuationResult}`}>
        <tbody>
          <tr>
            <th scope="row">{t('MINING.VALUATION_RESULT')}</th>
            <td className={resultStyle(result)}>
              {result > 0 ? '+' : ''}
              {formatRoundedDecimalValue(result, 2)}
            </td>
            <td>
              {costTt
                ? `${formatPercentageValue((earnedTt / costTt) * 100)}%`
                : '—'}
            </td>
          </tr>
          <tr>
            <th scope="row">{t('MINING.VALUATION_TTC_RESULT')}</th>
            <td className={resultStyle(resultTtc)}>
              {costTtc
                ? formatRoundedDecimalValue(earnedTtc - costTtc, 2)
                : '—'}
            </td>
            <td>
              {costTtc
                ? `${formatPercentageValue((earnedTtc / costTtc) * 100)}%`
                : '—'}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
