import { Outlet, useMatch } from 'react-router-dom';
import { useTranslations } from '@/i18n/useTranslations';
import MiningSessionsList from './sessionsList';

/** Keep the mining panel mounted and show the session cockpit on the current routes. */
export function MiningPageContent(): import('react').JSX.Element {
  const { t } = useTranslations();
  const running = useMatch('/mining/:sessionId/running');
  const current = useMatch('/mining/current');
  const isCurrentView = Boolean(running || current);
  return (
    <>
      <MiningSessionsList
        activeView={t(
          isCurrentView ? 'MINING.CURRENT_SESSION' : 'MINING.SESSIONS_LIST',
        )}
        isCurrentView={isCurrentView}
      />
      <Outlet />
    </>
  );
}
export default MiningPageContent;
