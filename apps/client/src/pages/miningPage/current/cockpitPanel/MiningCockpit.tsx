import { useId, useState } from 'react';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';

import { useTranslations } from '@/i18n/useTranslations';

import { SessionOverview } from './SessionOverviewTab';
import { ValuationsTab } from './ValuationsTab';

import styles from './mining-session-cockpit.module.scss';

type CockpitTab = (typeof tabs)[number];
const tabs = ['tools', 'valuations', 'claims'] as const;

/** Show the tools summary and the valuation and claim tabs for the current session. */
export function MiningCockpit({
  session,
  isPending,
  isError,
}: {
  session: CurrentMiningSessionResponse | null;
  isPending: boolean;
  isError: boolean;
}) {
  const { t } = useTranslations();
  const id = useId();
  const [activeTab, setActiveTab] = useState<CockpitTab>('tools');
  const labels = {
    tools: t('MINING.COCKPIT_TOOLS'),
    valuations: t('MINING.COCKPIT_VALUATIONS'),
    claims: t('MINING.COCKPIT_CLAIMS'),
  };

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
        ) : isPending ? (
          <p role="status">{t('MINING.CURRENT_LOADING')}</p>
        ) : isError ? (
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
      >
        {session && activeTab === 'valuations' && (
          <ValuationsTab session={session} />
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
