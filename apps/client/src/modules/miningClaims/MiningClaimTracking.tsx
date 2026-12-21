import type { ReactNode } from 'react';
import { ChatTrackerProvider } from '@/modules/chatTracker';
import { useMiningClaimEvents } from './useMiningClaimEvents';

const miningCategories = { claims: true, receivedItems: true };

type MiningClaimTrackingProps = {
  /** Open session that receives the claims; events are ignored without one. */
  sessionId: string | undefined;
  children: ReactNode;
};

/** Follow the chat log and record its claims in the given mining session. */
export function MiningClaimTracking({
  sessionId,
  children,
}: MiningClaimTrackingProps) {
  const onEvent = useMiningClaimEvents(sessionId);

  return (
    <ChatTrackerProvider categories={miningCategories} onEvent={onEvent}>
      {children}
    </ChatTrackerProvider>
  );
}
