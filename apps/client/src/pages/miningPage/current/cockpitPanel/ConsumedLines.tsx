import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { formatFixedDecimalValue } from '@/shared/utils/numbers';

import styles from './mining-session-cockpit.module.scss';

/** Detail the session cost: probes, every tool and enhancer consumed so far, then the total. */
export function ConsumedLines({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  const { t } = useTranslations();

  const probeCost = formatFixedDecimalValue(session.probeCostTt);
  // An equipped enhancer keeps a line at zero until its first use.
  const lines = session.consumedLines.filter(
    ({ category, quantity }) => category !== 'ENHANCER' || quantity,
  );

  return (
    <table
      className={`${styles.valuationTable} ${styles.summaryTable}`}
      aria-label={t('MINING.CONSUMED')}
    >
      <thead>
        <tr>
          <th scope="col">{t('MINING.CONSUMED')}</th>
          <th scope="col">TT</th>
          <th scope="col">TTC</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">{t('MINING.PROBES')}</th>
          <td>{probeCost}</td>
          <td>{probeCost}</td>
        </tr>
        {lines.map((line) => (
          <tr key={line.id}>
            <th scope="row">
              {line.item.name}
              {line.quantity != null && ` × ${line.quantity}`}
            </th>
            {line.category === 'EXCAVATOR' && !Number(line.decayTt) ? (
              <td colSpan={2}>{t('MINING.SETUP.CLOSING_COST')}</td>
            ) : (
              <>
                <td>{formatFixedDecimalValue(line.costTt)}</td>
                <td>{formatFixedDecimalValue(line.costTtc)}</td>
              </>
            )}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{t('MINING.SESSION_TABLE.TOTAL')}</th>
          <td>{formatFixedDecimalValue(session.cost.tt)}</td>
          <td>{formatFixedDecimalValue(session.cost.ttc)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
