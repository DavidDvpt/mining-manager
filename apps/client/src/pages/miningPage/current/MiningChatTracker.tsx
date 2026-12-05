import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  getApiV1MiningSessionIdClaims,
  getGetApiV1LootMiningQueryOptions,
  getGetApiV1MiningSessionIdLinesQueryKey,
  useGetApiV1LootMining,
  useGetApiV1Me,
} from '@/api/generated/miningManagerAPI';
import { useTranslations } from '@/i18n/useTranslations';
import { ChatTrackerFormModal } from '@/shared/chat-tracker';
import {
  ClaimPersistence,
  type ClaimSyncFailure,
} from '@/shared/chat-tracker/claims/claim-persistence';
import { useClaimNotifications } from '@/shared/chat-tracker/claims/useClaimNotifications';
import {
  appendMiningChatEntry,
  toMiningChatEntry,
  type MiningChatEntry,
} from '@/shared/chat-tracker/mining-chat-journal';
import type { MiningOutletContext } from '@/shared/types/mining';
import { MiningClaimToastImage } from './MiningClaimToastImage';
import { useClaimMutations } from './useClaimMutations';

const miningCategories = { claims: true, receivedItems: true, globals: true };
const catalogueParams = { search_type: 'OE' } as const;
const errorMessages = {
  catalogue: 'TRACKER.CLAIM_SYNC_CATALOGUE',
  create: 'TRACKER.CLAIM_SYNC_CREATE',
  'create-unknown': 'TRACKER.CLAIM_SYNC_CREATE_UNKNOWN',
  deplete: 'TRACKER.CLAIM_SYNC_DEPLETE',
  'deplete-unknown': 'TRACKER.CLAIM_SYNC_DEPLETE_UNKNOWN',
  quantity: 'TRACKER.CLAIM_SYNC_QUANTITY',
} as const;

/** Connect chat notifications and ordered claim writes to the current session. */
export function MiningChatTracker({
  sessionId,
  settings,
}: {
  sessionId: string;
  settings: MiningOutletContext | null;
}) {
  const { t } = useTranslations();
  const client = useQueryClient();
  const userId = useGetApiV1Me().data?.id;
  const { create, update, publish, refresh } = useClaimMutations(sessionId);
  useGetApiV1LootMining(catalogueParams);

  const [localPersistence] = useState(() => new ClaimPersistence());

  const persistence = settings?.claimPersistence ?? localPersistence;
  const onEvent = useClaimNotifications(
    persistence.tracker,
    MiningClaimToastImage,
    /** Queue only claim transitions, passing parsed catalogue IDs and quantities to the API. */
    (transition, onDepleted) =>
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
          /** Link the journal's local claim ID to the server's creation response. */
          onCreated: (claimId, persistedClaimId) =>
            record({ type: 'claim-linked', claimId, persistedClaimId }),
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
      ),
    /** Journal incoming mining events independently of the API writes. */
    (event, result) => {
      const entry = toMiningChatEntry(event, result);
      if (entry) record(entry);
    },
  );

  /** Store parsed fields under the authenticated account and report local storage errors. */
  function record(entry: MiningChatEntry) {
    if (!userId) return;
    void appendMiningChatEntry({ userId, sessionId }, entry).catch(() => {
      toast.error(t('TRACKER.CLAIM_JOURNAL_ERROR'), {
        id: `mining-journal:${userId}:${sessionId}`,
      });
    });
  }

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

  /** Buffer chat delivery until existing open claims and their catalogue types have loaded. */
  function onReadyEvent(event: Parameters<typeof onEvent>[0]): void {
    void persistence.initialize(async () => {
      const [collection, catalogue] = await Promise.all([
        getApiV1MiningSessionIdClaims(sessionId),
        client.fetchQuery(getGetApiV1LootMiningQueryOptions(catalogueParams)),
      ]);

      return { claims: collection.claims, catalogue };
    }).then(() => onEvent(event)).catch(() => {
      toast.error(t('MINING.CLAIMS_LOAD_ERROR'), { id: `claim-resume:${sessionId}` });
    });
  }

  return (
    <ChatTrackerFormModal
      categories={miningCategories}
      onEvent={onReadyEvent}
      requested={settings?.trackerRequested}
      onRequestHandled={settings?.onTrackerRequestHandled}
      onRunningChange={settings?.onTrackerRunningChange}
      toggleRequested={settings?.trackerToggleRequested}
      onToggleHandled={settings?.onTrackerToggleHandled}
    />
  );
}
