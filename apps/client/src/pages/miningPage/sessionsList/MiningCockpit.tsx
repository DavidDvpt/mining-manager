import { useId, useState, type KeyboardEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import {
  getGetApiV1MiningCurrentQueryKey,
  useGetApiV1MiningCurrent,
  usePostApiV1MiningSessionIdEnhancersItemIdConsume,
} from '@/api/generated/miningManagerAPI';
import type {
  CurrentMiningSessionResponse,
  ItemSummaryResponse,
  MiningEnhancerUsageResponse,
} from '@/api/generated/model';
import { getItemImageUrl } from '@/config/images';
import { useTranslations } from '@/i18n/useTranslations';
import { EntropiaImage } from '@/shared/components/entropiaImage';

import { MiningEnhancerRecovery } from './MiningEnhancerRecovery';
import styles from './mining-sessions-list.module.scss';

const tabs = ['session', 'claims'] as const;
type CockpitTab = (typeof tabs)[number];

type SocketGroupProps = {
  label: string;
  tier: number;
  enhancers: MiningEnhancerUsageResponse[];
  onConsume: (itemId: string) => void;
  disabled: boolean;
};

/** Show unlocked sockets and any recorded enhancer usage for one tool role. */
function SocketGroup({
  label,
  tier,
  enhancers,
  onConsume,
  disabled,
}: SocketGroupProps) {
  const { t } = useTranslations();
  const socketCount = Math.max(tier, ...enhancers.map(({ socket }) => socket));
  if (socketCount === 0) return null;

  return (
    <ul className={styles.sockets} aria-label={label}>
      {Array.from({ length: socketCount }, (_, index) => {
        const socket = index + 1;
        const selected = enhancers.filter(
          (enhancer) => enhancer.socket === socket,
        );

        return selected.length ? (
          selected.map(({ item, quantity, stock }) => (
            <li className={styles.socket} key={item.id}>
              <span>S{socket}</span>
              <EntropiaImage
                url={getItemImageUrl(item.imgId, 'micro')}
                alt={item.name}
                size="small"
              />
              <span title={t('MINING.ENHANCER_USED')}>
                <strong>{quantity}</strong>
              </span>
              <span>
                {t('MINING.ENHANCER_STOCK').replace('{stock}', String(stock))}
              </span>
              <button
                type="button"
                onClick={() => onConsume(item.id)}
                disabled={disabled || quantity >= stock}
                aria-label={t('MINING.ENHANCER_INCREMENT').replace(
                  '{item}',
                  item.name,
                )}
              >
                +1
              </button>
            </li>
          ))
        ) : (
          <li className={styles.socket} key={socket}>
            <span>S{socket}</span>
            <span
              className={styles.emptySocket}
              title={t('MINING.NO_ENHANCER')}
            >
              —
            </span>
            <strong>0</strong>
          </li>
        );
      })}
    </ul>
  );
}

/** Show an equipment thumbnail and catalogue name, with the tier when supplied. */
function EquipmentRow({
  item,
  tier,
}: {
  item: ItemSummaryResponse;
  tier?: number | null;
}) {
  return (
    <div className={styles.equipmentRow}>
      <EntropiaImage
        url={getItemImageUrl(item.imgId, 'micro')}
        alt=""
        size="small"
      />
      <span>
        {item.name}
        {tier != null && ` T${tier}`}
      </span>
    </div>
  );
}

/** Render the API-provided clicks, equipment model and tool socket usage. */
function SessionOverview({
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
  /** Record a unit of usage for the selected enhancer on the active session. */
  function consume(itemId: string) {
    increment.mutate({ sessionId: session.id, itemId, data: { quantity: 1 } });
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
      {finder && <EquipmentRow item={finder.item} tier={finderTier} />}
      <SocketGroup
        label={t('MINING.FINDER')}
        tier={finderTier}
        enhancers={session.finderEnhancers}
        onConsume={consume}
        disabled={increment.isPending || session.enhancerRecoveryRequired}
      />
      {amplifier && <EquipmentRow item={amplifier.item} />}
      {(session.excavators.length > 0 ||
        session.excavatorEnhancers.length > 0) && (
        <div className={styles.excavation}>
          {session.excavators.map(({ id, item, tier }) => (
            <EquipmentRow key={id} item={item} tier={tier ?? 0} />
          ))}
          <SocketGroup
            label={t('MINING.SETUP.EXCAVATORS')}
            tier={excavatorTier}
            enhancers={session.excavatorEnhancers}
            onConsume={consume}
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

/** Show the current session summary alongside the claims tab. */
export function MiningCockpit() {
  const { t } = useTranslations();
  const { sessionId } = useParams();
  const current = useGetApiV1MiningCurrent();
  const id = useId();
  const [activeTab, setActiveTab] = useState<CockpitTab>('session');
  const labels = {
    session: t('MINING.COCKPIT_SESSION'),
    claims: t('MINING.COCKPIT_CLAIMS'),
  };
  const session =
    !sessionId || current.data?.id === sessionId ? current.data : null;

  /** Select and focus a cockpit tab using the horizontal tab navigation keys. */
  function onTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    tab: CockpitTab,
  ) {
    let nextTab: CockpitTab;
    switch (event.key) {
      case 'Home':
        nextTab = 'session';
        break;
      case 'End':
        nextTab = 'claims';
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        nextTab = tab === 'session' ? 'claims' : 'session';
        break;
      default:
        return;
    }
    event.preventDefault();
    setActiveTab(nextTab);
    event.currentTarget.parentElement
      ?.querySelector<HTMLButtonElement>(`[aria-controls="${id}-${nextTab}"]`)
      ?.focus();
  }

  return (
    <>
      <div
        className={styles.tabs}
        role="tablist"
        aria-labelledby="cockpit-title"
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`${id}-tab-${tab}`}
            aria-controls={`${id}-${tab}`}
            aria-selected={activeTab === tab}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => setActiveTab(tab)}
            onKeyDown={(event) => onTabKeyDown(event, tab)}
          >
            {labels[tab]}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-session`}
        aria-labelledby={`${id}-tab-session`}
        hidden={activeTab !== 'session'}
        tabIndex={0}
      >
        {session ? (
          <SessionOverview session={session} />
        ) : current.isPending ? (
          <p role="status">{t('MINING.CURRENT_LOADING')}</p>
        ) : current.isError ? (
          <p role="alert">{t('MINING.CURRENT_LOAD_ERROR')}</p>
        ) : (
          <p>{t('MINING.CURRENT_UNAVAILABLE')}</p>
        )}
      </div>
      <div
        role="tabpanel"
        id={`${id}-claims`}
        aria-labelledby={`${id}-tab-claims`}
        hidden={activeTab !== 'claims'}
        tabIndex={0}
      />
    </>
  );
}
