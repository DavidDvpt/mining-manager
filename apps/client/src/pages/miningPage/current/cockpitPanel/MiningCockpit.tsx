import { Tab, TabContent, TabList, Tabs } from '@em-app/ui';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';

import { useTranslations } from '@/i18n/useTranslations';

import { SessionOverview } from './SessionOverviewTab';
import { ValuationsTab } from './ValuationsTab';
import { SummaryTab } from './SummaryTab';
import { ClaimList } from './claim-tab/ClaimList';

import styles from './mining-session-cockpit.module.scss';

type CockpitTab = (typeof tabs)[number];
const tabs = ['summary', 'tools', 'valuations', 'claims'] as const;

/** Show the summary, tools, valuation and claim tabs for the current session. */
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
    summary: t('MINING.COCKPIT_SUMMARY'),
    tools: t('MINING.COCKPIT_TOOLS'),
    valuations: t('MINING.COCKPIT_VALUATIONS'),
    claims: t('MINING.COCKPIT_CLAIMS'),
  };

  const unavailable = isPending ? (
    <p role="status">{t('MINING.CURRENT_LOADING')}</p>
  ) : isError ? (
    <p role="alert">{t('MINING.CURRENT_LOAD_ERROR')}</p>
  ) : (
    <p>{t('MINING.CURRENT_UNAVAILABLE')}</p>
  );

  return (
    <Tabs defaultValue="summary">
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
      <TabContent value="summary" className={styles.claimPanel}>
        {session ? <SummaryTab session={session} /> : unavailable}
      </TabContent>
      <TabContent value="tools" className={styles.panel}>
        {session ? <SessionOverview session={session} /> : unavailable}
      </TabContent>
      <TabContent value="valuations" className={styles.panel}>
        {session && <ValuationsTab session={session} />}
      </TabContent>
      <TabContent value="claims" className={styles.claimPanel}>
        {session && <ClaimList key={session.id} sessionId={session.id} />}
      </TabContent>
    </Tabs>
  );
}
