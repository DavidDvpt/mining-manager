import { CurrentMiningSessionResponse } from "@/api/generated/model";
import { MiningEnhancerRecovery } from "../MiningEnhancerRecovery";
import { useTranslations } from "@/i18n/useTranslations";
import { useQueryClient } from "@tanstack/react-query";
import { getGetApiV1MiningCurrentQueryKey,usePostApiV1MiningSessionIdEnhancersItemIdConsume } from "@/api/generated/miningManagerAPI";
import { EquipmentRow } from "./EquipementRow";
import { SocketGroup } from "./SocketGroup";

import styles from './mining-session-cockpit.module.scss';

/** Render the API-provided clicks, equipment model and tool socket usage. */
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
  const excavatorTier = Math.max(
    0,
    ...session.excavators.map(({ tier }) => tier ?? 0),
  );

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
        disabled={increment.isPending || session.enhancerRecoveryRequired}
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
            disabled={increment.isPending || session.enhancerRecoveryRequired}
          />
        </div>
      )}
      {increment.isError && !session.enhancerRecoveryRequired && (
        <p role="alert">{t('MINING.ENHANCER_SAVE_ERROR')}</p>
      )}
      {session.enhancerRecoveryRequired && (
        <MiningEnhancerRecovery
          sessionId={session.id}
          finderTier={finderTier}
          excavatorTier={excavatorTier}
          finderEnhancers={session.finderEnhancers}
          excavatorEnhancers={session.excavatorEnhancers}
        />
      )}
    </div>
  );
}