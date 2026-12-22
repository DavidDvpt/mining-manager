import { CurrentMiningSessionResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1MiningCurrentQueryKey,
  usePostApiV1MiningSessionIdEnhancersItemIdConsume,
} from '@/api/generated/miningManagerAPI';
import { ConsumedLines } from './ConsumedLines';
import { EquipmentRow } from './EquipementRow';
import { SocketGroup } from './SocketGroup';

import styles from './mining-session-cockpit.module.scss';

/** Render the API-provided clicks, equipment, socket usage and consumed lines. */
export function SessionOverview({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  const { t } = useTranslations();
  const client = useQueryClient();
  const increment = usePostApiV1MiningSessionIdEnhancersItemIdConsume({
    mutation: {
      onSettled: () =>
        client.invalidateQueries({
          queryKey: getGetApiV1MiningCurrentQueryKey(),
        }),
    },
  });
  /** Adjust usage of a selected enhancer by one on the active session. */
  function adjust(itemId: string, delta: -1 | 1) {
    increment.mutate({
      sessionId: session.id,
      itemId,
      data: { quantity: delta },
    });
  }
  const finder = session.finder[0];
  const amplifier = session.finderAmplifiers[0];
  const finderTier = session.finderTier ?? 0;

  return (
    <div className={styles.sessionDetails}>
      <strong className={styles.clickCount}>
        {session.clics} {t('MINING.SETUP.CLICKS')}
      </strong>
      <div className={styles.equipmentList}>
        {finder && <EquipmentRow item={finder.item} tier={finderTier} />}
        {amplifier && <EquipmentRow item={amplifier.item} />}
      </div>
      <SocketGroup
        label={t('MINING.FINDER')}
        enhancers={session.finderEnhancers}
        onAdjust={adjust}
        disabled={increment.isPending}
      />
      {(session.excavators.length > 0 ||
        session.excavatorEnhancers.length > 0) && (
        <div className={styles.excavation}>
          <div className={styles.equipmentList}>
            {session.excavators.map(({ id, item, tier }) => (
              <EquipmentRow key={id} item={item} tier={tier ?? 0} />
            ))}
          </div>
          <SocketGroup
            label={t('MINING.SETUP.EXCAVATORS')}
            enhancers={session.excavatorEnhancers}
            onAdjust={adjust}
            disabled={increment.isPending}
          />
        </div>
      )}
      {increment.isError && (
        <p role="alert">{t('MINING.ENHANCER_SAVE_ERROR')}</p>
      )}
      <ConsumedLines session={session} />
    </div>
  );
}
