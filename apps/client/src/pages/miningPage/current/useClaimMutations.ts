import { replaceEqualDeep, useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1MiningSessionIdClaimsQueryKey,
  usePatchApiV1MiningSessionIdClaimsClaimId,
  usePostApiV1MiningSessionIdClaims,
} from '@/api/generated/miningManagerAPI';
import type {
  ClaimCollectionResponse,
  ClaimResponse,
} from '@/api/generated/model';

/** Preserve the visible insertion order of known IDs across server refetches. */
export function preserveClaimOrder(
  previous: unknown,
  next: unknown,
): ClaimCollectionResponse {
  const cached = previous as ClaimCollectionResponse | undefined;
  const incoming = next as ClaimCollectionResponse;
  const order = new Map(
    cached?.claims.map((claim, index) => [claim.id, index]),
  );
  const claims = [...incoming.claims].sort(
    (left, right) =>
      (order.get(left.id) ?? order.size) - (order.get(right.id) ?? order.size),
  );
  return replaceEqualDeep(cached, { ...incoming, claims });
}

/** Expose existing claim mutations and publish enriched responses to the session query. */
export function useClaimMutations(sessionId: string) {
  const client = useQueryClient();
  const mutation = {
    retry: false,
    scope: { id: `mining-claims:${sessionId}` },
    onSuccess: publish,
  } as const;
  const create = usePostApiV1MiningSessionIdClaims({ mutation });
  const update = usePatchApiV1MiningSessionIdClaimsClaimId({ mutation });
  const queryKey = getGetApiV1MiningSessionIdClaimsQueryKey(sessionId);

  /** Refresh the session's full claim collection with its existing generated query key. */
  function refresh() {
    void client.invalidateQueries({ queryKey, exact: true });
  }

  /** Upsert one response immediately and refresh the full collection in the background. */
  async function publish(claim: ClaimResponse): Promise<void> {
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData<ClaimCollectionResponse>(queryKey, (previous) => {
      const claims = [...(previous?.claims ?? [])];
      const index = claims.findIndex((entry) => entry.id === claim.id);
      if (index >= 0) claims[index] = claim;
      else claims.push(claim);

      const totals = new Map<string, number>();
      for (const entry of claims) {
        totals.set(entry.itemId, (totals.get(entry.itemId) ?? 0) + entry.qty);
      }
      return {
        claims,
        result: Array.from(totals, ([itemId, qty]) => ({ itemId, qty })),
      };
    });
    refresh();
  }

  return { create, update, publish, refresh };
}
