import { useGetApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import { ChatTrackerProvider } from '@/modules/chatTracker';
import { useMiningClaimEvents } from './claims/useMiningClaimEvents';
import { MiningLayout } from './MiningLayout';

const miningCategories = { claims: true, receivedItems: true };

/** Follow the chat log for the open session's claims on every mining route. */
export function MiningPage(): import('react').JSX.Element {
  const current = useGetApiV1MiningCurrent();
  const onEvent = useMiningClaimEvents(current.data?.id);

  return (
    <ChatTrackerProvider categories={miningCategories} onEvent={onEvent}>
      <MiningLayout current={current} />
    </ChatTrackerProvider>
  );
}
export default MiningPage;
