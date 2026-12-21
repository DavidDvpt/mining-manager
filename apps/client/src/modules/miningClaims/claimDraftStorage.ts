/** Extracted totals counted from the chat for one claim, as exact decimal strings. */
export type ClaimTotal = { quantity: string; tt: string };

/** Counting still in progress for a session, by server claim ID. */
export type ClaimDraft = {
  totals: Record<string, ClaimTotal>;
  /** Claim that received the last extraction: the next depletion closes it. */
  lastClaimId?: string;
};

const prefix = 'mining-claims:';

/** Check a stored total before its strings reach exact decimal arithmetic. */
function isTotal(value: unknown): value is ClaimTotal {
  const total = value as ClaimTotal | null;
  return (
    /^\d+$/.test(String(total?.quantity)) &&
    /^\d+(\.\d+)?$/.test(String(total?.tt))
  );
}

/** Read the draft of a session; missing, invalid or unavailable storage yields an empty one. */
export function loadClaimDraft(sessionId: string): ClaimDraft {
  try {
    const stored = JSON.parse(
      localStorage.getItem(prefix + sessionId) ?? '{}',
    ) as Partial<ClaimDraft> | null;
    return {
      totals: Object.fromEntries(
        Object.entries(stored?.totals ?? {}).filter(([, total]) =>
          isTotal(total),
        ),
      ),
      ...(typeof stored?.lastClaimId === 'string' && {
        lastClaimId: stored.lastClaimId,
      }),
    };
  } catch {
    return { totals: {} };
  }
}

/** Write a draft, or drop its key once nothing is left to resume. */
function store(sessionId: string, draft: ClaimDraft): void {
  try {
    if (Object.keys(draft.totals).length)
      localStorage.setItem(prefix + sessionId, JSON.stringify(draft));
    else localStorage.removeItem(prefix + sessionId);
  } catch {
    // Counting continues in memory when the browser refuses the storage.
  }
}

/** Save the total of one claim, and whether it received the last extraction. */
export function saveClaimTotal(
  sessionId: string,
  claimId: string,
  { quantity, tt }: ClaimTotal,
  isLast: boolean,
): void {
  const draft = loadClaimDraft(sessionId);
  draft.totals[claimId] = { quantity, tt };
  if (isLast) draft.lastClaimId = claimId;
  store(sessionId, draft);
}

/** Forget one claim once it is closed. */
export function removeClaimTotal(sessionId: string, claimId: string): void {
  const draft = loadClaimDraft(sessionId);
  delete draft.totals[claimId];
  if (draft.lastClaimId === claimId) delete draft.lastClaimId;
  store(sessionId, draft);
}

/** Delete the drafts left by every other session. */
export function clearOtherDrafts(sessionId: string): void {
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith(prefix) && key !== prefix + sessionId)
        localStorage.removeItem(key);
  } catch {
    // Leftover drafts are never read by another session.
  }
}
