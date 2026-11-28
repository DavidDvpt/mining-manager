import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { MiningLootPanel } from './lootPanel/MiningLootPanel';

/** Mount the loot panel only for the requested current session. */
export function CurrentMiningLoot({
  session,
}: {
  session: CurrentMiningSessionResponse;
}) {
  return (
    <MiningLootPanel
      sessionId={session.id}
      searchType={
        session.searchType === 'EO'
          ? 'OE'
          : session.searchType === 'O'
            ? 'O'
            : 'E'
      }
    />
  );
}
