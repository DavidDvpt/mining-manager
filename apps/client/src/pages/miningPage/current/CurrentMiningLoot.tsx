import { useParams } from 'react-router-dom';
import { useGetApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import { MiningLootPanel } from './lootPanel/MiningLootPanel';

/** Mount the loot panel only for the requested current session. */
export function CurrentMiningLoot() {
  const current = useGetApiV1MiningCurrent();
  const { sessionId } = useParams();

  return current.data && (!sessionId || sessionId === current.data.id) ? (
    <MiningLootPanel
      sessionId={current.data.id}
      searchType={
        current.data.searchType === 'EO'
          ? 'OE'
          : current.data.searchType === 'O'
            ? 'O'
            : 'E'
      }
    />
  ) : null;
}
