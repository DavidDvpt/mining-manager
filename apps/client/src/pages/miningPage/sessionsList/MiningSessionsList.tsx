import { Panel } from '@/shared/components';
import { useTranslations } from '@/i18n/useTranslations';

/** Display the mining sessions list page. */
export function MiningSessionsList(): import('react').JSX.Element {
  const { t } = useTranslations();
  return (
    <Panel>
      <h1>{t('MINING.SESSIONS_LIST')}</h1>
    </Panel>
  );
}

export default MiningSessionsList;
