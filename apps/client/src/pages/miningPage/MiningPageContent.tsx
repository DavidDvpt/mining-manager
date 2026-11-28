import { Outlet, useMatch } from 'react-router-dom';
import MiningSessionsList from './sessionsList';

/** Keep the mining panel mounted and show the session cockpit on the current routes. */
export function MiningPageContent(): import('react').JSX.Element {
  const running = useMatch('/mining/:sessionId/running');
  const current = useMatch('/mining/current');

  const isCurrentView = Boolean(running || current);
  return (
    <>
      <MiningSessionsList isCurrentView={isCurrentView} />
      <Outlet />
    </>
  );
}
export default MiningPageContent;
