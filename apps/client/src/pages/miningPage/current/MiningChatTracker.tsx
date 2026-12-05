import { useGetApiV1LootMining } from '@/api/generated/miningManagerAPI';
import { ChatTrackerFormModal } from '@/shared/chat-tracker';
import { useClaimNotifications } from '@/shared/chat-tracker/claims/useClaimNotifications';
import type { MiningOutletContext } from '@/shared/types/mining';
import { MiningClaimToastImage } from './MiningClaimToastImage';

const miningCategories = { claims: true, receivedItems: true, globals: true };

/** Connect the session's sidebar and mining claim notifications to the shared chat tracker. */
export function MiningChatTracker({
  settings,
}: {
  settings: MiningOutletContext | null;
}) {
  useGetApiV1LootMining({ search_type: 'OE' });
  const onEvent = useClaimNotifications(
    settings?.claimTracker,
    MiningClaimToastImage,
  );

  return (
    <ChatTrackerFormModal
      categories={miningCategories}
      onEvent={onEvent}
      requested={settings?.trackerRequested}
      onRequestHandled={settings?.onTrackerRequestHandled}
      onRunningChange={settings?.onTrackerRunningChange}
      toggleRequested={settings?.trackerToggleRequested}
      onToggleHandled={settings?.onTrackerToggleHandled}
    />
  );
}
