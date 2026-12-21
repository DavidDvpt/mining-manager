import { CloseSessionModal } from './closeSession/CloseSessionModal';
import { Panel, Section } from '@/shared/components';
import { useTranslations } from '@/i18n/useTranslations';
import { useLocation, useNavigate, Outlet, useParams } from 'react-router-dom';
import {
  getGetApiV1MiningCurrentQueryKey,
  useGetApiV1MiningCurrent,
} from '@/api/generated/miningManagerAPI';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { CurrentMiningLoot } from './current/CurrentMiningLoot';
import { ChatTrackerStatus } from '@/modules/chatTracker';
import { MiningCockpit } from './current/cockpitPanel/MiningCockpit';
import { cn } from '@/lib/utils/styles';
import styles from './sessionsList/mining-sessions-list.module.scss';

/** Display the matching open session and, on the current route, the chat tracker status. */
export function MiningSessionCurrent({
  close = false,
}: { close?: boolean } = {}): import('react').JSX.Element {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const { sessionId } = useParams();
  const location = useLocation();
  const state = location.state as {
    session?: CurrentMiningSessionResponse;
  } | null;
  const initialSession =
    state?.session && state.session.id === sessionId
      ? state.session
      : undefined;
  const current = useGetApiV1MiningCurrent({
    query: {
      queryKey: getGetApiV1MiningCurrentQueryKey(),
      initialData: initialSession,
      refetchOnMount: initialSession ? false : true,
    },
  });
  const session =
    current.data && current.data.id === sessionId ? current.data : null;

  return (
    <Panel className={cn(styles.page, styles.current)}>
      <Section className={styles.loots} aria-labelledby="mining-title">
        <h1 id="mining-title">{t('MINING.LOOTS')}</h1>
        {session && !close && <ChatTrackerStatus />}
        {session && <CurrentMiningLoot session={session} />}
      </Section>
      <Section className={styles.cockpit} aria-labelledby="cockpit-title">
        <h2 id="cockpit-title">{t('MINING.COCKPIT')}</h2>
        {session && close && (
          <CloseSessionModal
            session={session}
            onCancel={() => navigate(`/mining/${session.id}/current`)}
          />
        )}
        <MiningCockpit
          session={session}
          isPending={current.isPending}
          isError={current.isError}
        />
      </Section>
      <Outlet />
    </Panel>
  );
}
export default MiningSessionCurrent;
