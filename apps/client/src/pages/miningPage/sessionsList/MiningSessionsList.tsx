import { Panel, Section } from '@/shared/components';
import { useTranslations } from '@/i18n/useTranslations';

import { CurrentMiningLoot } from '../current/CurrentMiningLoot';
import { MiningCockpit } from '../current/cockpitPanel/MiningCockpit';
import styles from './mining-sessions-list.module.scss';

type MiningSessionsListProps = {
  isCurrentView: boolean;
};

/** Render the Loots panel and show cockpit tabs for the current session. */
export function MiningSessionsList({
  isCurrentView,
}: MiningSessionsListProps): import('react').JSX.Element {
  const { t } = useTranslations();

  return (
    <Panel className={styles.page}>
      <>
        <Section className={styles.loots} aria-labelledby="mining-title">
          <h1 id="mining-title">{t('MINING.LOOTS')}</h1>
          {isCurrentView && <CurrentMiningLoot />}
        </Section>
        <Section className={styles.cockpit} aria-labelledby="cockpit-title">
          <h2 id="cockpit-title">{t('MINING.COCKPIT')}</h2>
          {isCurrentView && <MiningCockpit />}
        </Section>
      </>
    </Panel>
  );
}

export default MiningSessionsList;
