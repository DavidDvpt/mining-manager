import { Tab, TabContent, TabList, Tabs } from '@em-app/ui';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';

import { useTranslations } from '@/i18n/useTranslations';

import { SessionOverview } from './SessionOverviewTab';
import { ValuationsTab } from './ValuationsTab';
import { ClaimsTab } from './claim-tab/ClaimsTab';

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
  const labels: Record<CockpitTab, string> = {
    tools: t('MINING.COCKPIT_TOOLS'),
    valuations: t('MINING.COCKPIT_VALUATIONS'),
    claims: t('MINING.COCKPIT_CLAIMS'),
  };

  return (
    <Tabs defaultValue="tools">
      <TabList className={styles.tabs} aria-labelledby="cockpit-title">
        {tabs.map((tab) => (
          <Tab
            key={tab}
            value={tab}
            className={styles.tab}
            selectedClassName={styles.tabSelected}
          >
            {labels[tab]}
          </Tab>
        ))}
      </TabList>
      <TabContent value="tools">
        {session ? (
          <SessionOverview session={session} />
        ) : isPending ? (
          <p role="status">{t('MINING.CURRENT_LOADING')}</p>
        ) : isError ? (
          <p role="alert">{t('MINING.CURRENT_LOAD_ERROR')}</p>
        ) : (
          <p>{t('MINING.CURRENT_UNAVAILABLE')}</p>
        )}
      </TabContent>
      <TabContent value="valuations">
        {session && <ValuationsTab session={session} />}
      </TabContent>
      <TabContent value="claims">
        {session && <ClaimsTab key={session.id} sessionId={session.id} />}
      </TabContent>
    </Tabs>
  );
}
