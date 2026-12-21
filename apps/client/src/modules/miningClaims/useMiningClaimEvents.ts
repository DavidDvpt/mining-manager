import { useEffect, useRef } from 'react';
import { hashKey, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ChatEvent } from '@em-app/workers';
import {
  getApiV1MiningSessionIdClaims,
  getGetApiV1LootMiningQueryOptions,
  getGetApiV1MiningCurrentQueryKey,
  getGetApiV1MiningCurrentQueryOptions,
  getGetApiV1MiningSessionIdClaimsQueryKey,
  getGetApiV1MiningSessionIdLinesQueryKey,
  useGetApiV1LootMining,
} from '@/api/generated/miningManagerAPI';
import type { ClaimCollectionResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import { ClaimToastImage } from './ClaimToastImage';
import { useClaimMutations } from './useClaimMutations';
import { ClaimPersistence, type ClaimSyncFailure } from './claim-persistence';
import { ClaimTracker } from './claim-tracker';
import { useClaimNotifications } from './useClaimNotifications';

const catalogueParams = { search_type: 'OE' } as const;
const errorMessages = {
  catalogue: 'TRACKER.CLAIM_SYNC_CATALOGUE',
  create: 'TRACKER.CLAIM_SYNC_CREATE',
  'create-unknown': 'TRACKER.CLAIM_SYNC_CREATE_UNKNOWN',
  deplete: 'TRACKER.CLAIM_SYNC_DEPLETE',
  'deplete-unknown': 'TRACKER.CLAIM_SYNC_DEPLETE_UNKNOWN',
  quantity: 'TRACKER.CLAIM_SYNC_QUANTITY',
} as const;

const noSessionToast = 'claim-no-session';
/** Keeps hook calls unconditional while no session is open; never receives events. */
const noTracker = new ClaimTracker();

/**
 * Turn chat events into claim notifications and ordered API writes for the
 * open mining session. Returns the `onEvent` to give to `ChatTrackerProvider`.
 * Events wait for a session that is still loading; a discovery without any
 * open session warns the user once.
 */
export function useMiningClaimEvents(
  sessionId: string | undefined,
): (event: ChatEvent) => void {
  const { t } = useTranslations();
  const client = useQueryClient();
  const { create, update, publish, refresh } = useClaimMutations(
    sessionId ?? '',
  );
  useGetApiV1LootMining(catalogueParams);

  // One persistence per session, kept across renders and child routes.
  const owner = useRef<{ sessionId: string; persistence: ClaimPersistence }>(
    undefined,
  );
  if (!sessionId) owner.current = undefined;
  else if (owner.current?.sessionId !== sessionId) {
    owner.current = { sessionId, persistence: new ClaimPersistence(sessionId) };
  }
  const persistence = owner.current?.persistence;

  /** Follow the shared claim list to notice claims closed from the Claims tab. */
  useEffect(() => {
    if (!sessionId) return;
    const claimsHash = hashKey(
      getGetApiV1MiningSessionIdClaimsQueryKey(sessionId),
    );
    return client.getQueryCache().subscribe(({ type, query }) => {
      if (type !== 'updated' || query.queryHash !== claimsHash) return;
      const data = query.state.data as ClaimCollectionResponse | undefined;
      if (data) owner.current?.persistence.retireDepleted(data.claims);
    });
  }, [client, sessionId]);

  const onEvent = useClaimNotifications(
    persistence?.tracker ?? noTracker,
    ClaimToastImage,
    /** Queue only claim transitions, passing parsed catalogue IDs and quantities to the API. */
    (transition, onDepleted) => {
      if (!sessionId || !persistence) return;
      persistence.persist(
        transition,
        {
          catalogue: () =>
            client.fetchQuery(
              getGetApiV1LootMiningQueryOptions(catalogueParams),
            ),
          create: (itemId) =>
            create.mutateAsync({
              sessionId,
              data: { item_id: itemId, qty: 0, is_hof: false },
            }),
          deplete: (claimId, qty) =>
            update.mutateAsync({
              sessionId,
              claimId,
              data: { qty, isDepleted: true },
            }),
          read: async (claimId) => {
            const collection = await getApiV1MiningSessionIdClaims(sessionId);
            return collection.claims.find((claim) => claim.id === claimId);
          },
          publish,
          onError,
        },
        /** Refresh the server-aggregated Loot once the claim depletion is confirmed. */
        () => {
          onDepleted();
          void client.invalidateQueries({
            queryKey: getGetApiV1MiningSessionIdLinesQueryKey(sessionId),
            exact: true,
          });
        },
      );
    },
  );

  /** Show a failed write with the resource and the recovery action safe for that failure. */
  function onError({ claim, reason, retry }: ClaimSyncFailure) {
    if (reason === 'create-unknown') refresh();
    toast.error(
      t(errorMessages[reason]).replace('{resource}', claim.resource),
      {
        duration: Infinity,
        dismissible: !retry,
        action: retry && {
          label: t(
            reason === 'deplete-unknown'
              ? 'TRACKER.CLAIM_SYNC_VERIFY'
              : 'TRACKER.CLAIM_SYNC_RETRY',
          ),
          onClick: retry,
        },
      },
    );
  }

  /** Apply one event once existing open claims and their catalogue types have loaded. */
  async function deliver(event: ChatEvent): Promise<void> {
    if (!sessionId || !persistence) return;
    try {
      await persistence.initialize(async () => {
        const [collection, catalogue] = await Promise.all([
          getApiV1MiningSessionIdClaims(sessionId),
          client.fetchQuery(getGetApiV1LootMiningQueryOptions(catalogueParams)),
        ]);
        return { claims: collection.claims, catalogue };
      });
      onEvent(event);
      persistence.saveCount();
    } catch {
      toast.error(t('MINING.CLAIMS_LOAD_ERROR'), {
        id: `claim-resume:${sessionId}`,
      });
    }
  }

  // Queued events outlive the render that received them: always use the latest one.
  const latest = useRef({ sessionId, deliver });
  latest.current = { sessionId, deliver };
  const queue = useRef(Promise.resolve());
  const onSession = useRef<() => void>(undefined);

  /** Release the queue once the session it was waiting for is rendered. */
  useEffect(() => {
    if (!sessionId) return;
    toast.dismiss(noSessionToast);
    onSession.current?.();
    onSession.current = undefined;
  }, [sessionId]);

  /** Wait for a loading session, and check the server again on a discovery; false without session. */
  async function hasSession(event: ChatEvent): Promise<boolean> {
    if (latest.current.sessionId) return true;
    const current = client.getQueryState(getGetApiV1MiningCurrentQueryKey());
    const loading =
      current?.status === 'pending' && current.fetchStatus !== 'idle';
    const found = event.type === 'claim-found';
    if (!loading && !found) return false;
    try {
      const session = await client.fetchQuery({
        ...getGetApiV1MiningCurrentQueryOptions(),
        staleTime: 0,
      });
      if (!session) {
        if (found)
          toast.error(t('TRACKER.NO_SESSION'), {
            id: noSessionToast,
            duration: Infinity,
          });
        return false;
      }
    } catch {
      if (found)
        toast.error(t('MINING.CURRENT_LOAD_ERROR'), { id: noSessionToast });
      return false;
    }
    if (!latest.current.sessionId)
      await new Promise<void>((resolve) => {
        onSession.current = resolve;
      });
    return true;
  }

  /** Handle events one at a time, in file order. */
  return (event) => {
    queue.current = queue.current.then(async () => {
      if (await hasSession(event)) await latest.current.deliver(event);
    });
  };
}
