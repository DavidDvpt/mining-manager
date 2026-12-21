import { useGetApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import { MiningClaimTracking } from '@/modules/miningClaims';
import { MiningLayout } from './MiningLayout';

/** Render the mining routes, with claim tracking for the open session. */
export function MiningPage(): import('react').JSX.Element {
  const current = useGetApiV1MiningCurrent();

  return (
    <MiningClaimTracking sessionId={current.data?.id}>
      <MiningLayout current={current} />
    </MiningClaimTracking>
  );
}
export default MiningPage;
