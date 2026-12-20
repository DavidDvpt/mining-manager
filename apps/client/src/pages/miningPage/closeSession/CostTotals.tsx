import { useFormContext, useWatch } from 'react-hook-form';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { formatRoundedDecimalValue } from '@/shared';
import type { CloseSessionValues } from './closeSessionSchema';
import styles from './close-session.module.scss';

/** Show the session cost including the decays and enhancer corrections being entered. */
export function CostTotals({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  const { t } = useTranslations();
  const { control, formState } = useFormContext<CloseSessionValues>();
  const decays = useWatch({ control, name: 'decays' });
  const enhancers = useWatch({ control, name: 'enhancers' });
  let tt = Number(session.cost.tt);
  let ttc = Number(session.cost.ttc);

  for (const lot of session.excavators) {
    const decay =
      Number(decays?.[session.excavatorLineIds?.[lot.id] ?? '']) || 0;
    // The API only sends a markup percentage for limited tools.
    const percent = lot.purchaseMarkupPercent;
    tt += decay;
    ttc += percent == null ? decay : (decay * Number(percent)) / 100;
  }

  for (const entry of [
    ...session.finderEnhancers,
    ...session.excavatorEnhancers,
  ]) {
    const quantity = enhancers?.[entry.item.id];
    // An untouched counter is not submitted, so the recorded cost still applies.
    if (quantity === formState.defaultValues?.enhancers?.[entry.item.id])
      continue;
    const delta = (Number(quantity) || 0) - entry.quantity;
    tt += delta * Number(entry.unitTt ?? 0);
    ttc += delta * Number(entry.unitTtc ?? 0);
  }

  return (
    <dl className={styles.totals}>
      <div>
        <dt>{t('MINING.CLOSE_TOTAL_COST_TT')}</dt>
        <dd>{formatRoundedDecimalValue(tt)}</dd>
      </div>
      <div>
        <dt>{t('MINING.CLOSE_TOTAL_COST_TTC')}</dt>
        <dd>{formatRoundedDecimalValue(ttc)}</dd>
      </div>
    </dl>
  );
}
