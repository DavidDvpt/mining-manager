import { useId, useState, type KeyboardEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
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
import { Tooltip, TooltipProvider } from '@/shared/components/tooltip';

import { MiningEnhancerRecovery } from './MiningEnhancerRecovery';
import styles from './mining-sessions-list.module.scss';

const tabs = ['tools', 'valuations', 'claims'] as const;
type CockpitTab = (typeof tabs)[number];

type SocketGroupProps = {
  label: string;
  enhancers: MiningEnhancerUsageResponse[];
  onAdjust: (itemId: string, delta: -1 | 1) => void;
  disabled: boolean;
};

/** Show selected sockets with their stock, usage and bounded adjustment controls. */
function SocketGroup({ label, enhancers, onAdjust, disabled }: SocketGroupProps) {
  const { t } = useTranslations();
  if (!enhancers.length) return null;

  return (
    <TooltipProvider>
      <ul className={styles.sockets} aria-label={label}>
        {enhancers.map(({ socket, item, quantity, stock }) => (
          <li className={styles.socket} key={item.id}>
            <span>S{socket}</span>
            <Tooltip content={item.name}>
              <span tabIndex={0}>
                <EntropiaImage url={getItemImageUrl(item.imgId, 'micro')} alt={item.name} size="small" />
              </span>
            </Tooltip>
            <span title={`${t('MINING.ENHANCER_STOCK').replace('{stock}', String(stock))} / ${t('MINING.ENHANCER_USED')}`}>
              {stock} / {quantity}
            </span>
            <div className={styles.socketControls}>
              <button type="button" onClick={() => onAdjust(item.id, -1)} disabled={disabled || quantity <= 0}
                aria-label={t('MINING.ENHANCER_DECREMENT').replace('{item}', item.name)}>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onAdjust(item.id, 1)} disabled={disabled || quantity >= stock}
                aria-label={t('MINING.ENHANCER_INCREMENT').replace('{item}', item.name)}>
                <ChevronUp size={16} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </TooltipProvider>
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
  /** Adjust usage of a selected enhancer by one on the active session. */
  function adjust(itemId: string, delta: -1 | 1) {
    increment.mutate({ sessionId: session.id, itemId, data: { quantity: delta } });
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

/** Show the tools summary and the valuation and claim tabs for the current session. */
export function MiningCockpit() {
  const { t } = useTranslations();
  const { sessionId } = useParams();
  const current = useGetApiV1MiningCurrent();
  const id = useId();
  const [activeTab, setActiveTab] = useState<CockpitTab>('tools');
  const labels = {
    tools: t('MINING.COCKPIT_TOOLS'),
    valuations: t('MINING.COCKPIT_VALUATIONS'),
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
        nextTab = 'tools';
        break;
      case 'End':
        nextTab = 'claims';
        break;
      case 'ArrowLeft':
      case 'ArrowRight': {
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        nextTab = tabs[(tabs.indexOf(tab) + direction + tabs.length) % tabs.length];
        break;
      }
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
        id={`${id}-tools`}
        aria-labelledby={`${id}-tab-tools`}
        hidden={activeTab !== 'tools'}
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
        id={`${id}-valuations`}
        aria-labelledby={`${id}-tab-valuations`}
        hidden={activeTab !== 'valuations'}
        tabIndex={0}
      />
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
