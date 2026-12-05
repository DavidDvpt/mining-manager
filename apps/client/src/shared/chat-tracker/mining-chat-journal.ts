import type { ChatEvent, ClaimEvent, ReceivedItemEvent } from '@em-app/workers';
import type { ClaimResult } from '@/shared/types/claim';
import {
  miningChatJournalStore,
  miningChatSessionIndex,
  openTrackerStorage,
} from './tracker-storage';

type SessionScope = { userId: string; sessionId: string };

export type MiningChatEntry =
  | {
      type: 'claim-found';
      resource: string;
      timestamp?: string;
      claimId?: string;
    }
  | {
      type: 'item-received';
      item: string;
      quantity: string;
      ttValue?: string;
      timestamp?: string;
      claimId?: string;
    }
  | { type: 'claim-depleted'; timestamp?: string; claimId?: string }
  | { type: 'claim-linked'; claimId: string; persistedClaimId: string };

type JournalWrite = SessionScope & MiningChatEntry;
type JournalRow = JournalWrite & { sequence: number };

let pending: { rows: JournalWrite[]; committed: Promise<void> } | undefined;
let writes = Promise.resolve();

/** Project mining events onto the journal fields, including the claim they actually affected. */
export function toMiningChatEntry(
  event: ChatEvent,
  result?: ClaimResult,
): MiningChatEntry | undefined {
  if (event.category === 'receivedItems' && event.type === 'item-received') {
    const { item, quantity, ttValue, timestamp } = (event as ReceivedItemEvent)
      .payload;
    return {
      type: 'item-received',
      item,
      quantity,
      ttValue,
      timestamp,
      claimId: result?.kind === 'extracted' ? result.claimId : undefined,
    };
  }
  if (event.category !== 'claims') return;

  const claimEvent = event as ClaimEvent;
  if (claimEvent.type === 'claim-found') {
    const { resource, timestamp } = claimEvent.payload;
    return {
      type: 'claim-found',
      resource,
      timestamp,
      claimId: result?.kind === 'found' ? result.claim.id : undefined,
    };
  }
  if (claimEvent.type === 'claim-depleted') {
    return {
      type: 'claim-depleted',
      timestamp: claimEvent.payload.timestamp,
      claimId: result?.kind === 'depleted' ? result.claim.id : undefined,
    };
  }
  return undefined;
}

/** Commit one batch atomically, appending rows in their original order. */
async function writeRows(rows: JournalWrite[]): Promise<void> {
  const db = await openTrackerStorage();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(miningChatJournalStore, 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      const journal = transaction.objectStore(miningChatJournalStore);
      for (const row of rows) journal.add(row);
    });
  } finally {
    db.close();
  }
}

/** Append a parsed entry locally and resolve after its IndexedDB batch commits. */
export function appendMiningChatEntry(
  scope: SessionScope,
  entry: MiningChatEntry,
): Promise<void> {
  if (!pending) {
    const rows: JournalWrite[] = [];
    // Synchronous reader deliveries share one transaction.
    const committed = Promise.resolve().then(() => {
      pending = undefined;
      const write = writes.then(() => writeRows(rows));
      writes = write.catch(() => undefined);
      return write;
    });
    pending = { rows, committed };
  }
  pending.rows.push({ ...scope, ...entry });
  return pending.committed;
}

/** Read the stored journal in arrival order for exactly one user and session. */
export async function readMiningChatJournal({
  userId,
  sessionId,
}: SessionScope): Promise<JournalRow[]> {
  await pending?.committed;
  await writes;
  const db = await openTrackerStorage();
  try {
    return await new Promise<JournalRow[]>((resolve, reject) => {
      const request = db
        .transaction(miningChatJournalStore)
        .objectStore(miningChatJournalStore)
        .index(miningChatSessionIndex)
        .getAll([userId, sessionId]);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}
