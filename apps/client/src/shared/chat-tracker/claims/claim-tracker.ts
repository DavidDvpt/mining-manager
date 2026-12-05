import type { ChatEvent, ClaimEvent, ReceivedItemEvent } from '@em-app/workers';

import type { ClaimResult, TrackedClaim } from '@/shared/types/claim';
import { addDecimal } from '@/shared/utils/numbers';

/** Track ordered chat events and return claim transitions without UI or persistence effects. */
export class ClaimTracker {
  readonly active: TrackedClaim[] = [];
  readonly finalized: TrackedClaim[] = [];
  readonly diagnostics: string[] = [];
  private pendingDeed?: TrackedClaim['type'] | 'ambiguous';
  private lastExtracted?: string;

  /** Apply one parsed event and freeze depleted totals until the caller confirms finalization. */
  process(event: ChatEvent): ClaimResult | undefined {
    if (event.category === 'receivedItems' && event.type === 'item-received') {
      const payload = (event as ReceivedItemEvent).payload;
      const deed =
        payload.item === 'Mineral Resource Deed'
          ? 'Ore'
          : payload.item === 'Energy Matter Resource Deed'
            ? 'Enmatter'
            : undefined;
      if (deed) {
        const ambiguous = this.pendingDeed !== undefined;
        this.pendingDeed = ambiguous ? 'ambiguous' : deed;
        if (ambiguous) return this.diagnostic('ambiguous-deeds');
        return;
      }
      this.pendingDeed = undefined;
      const matches = this.active.filter(
        (claim) => claim.status === 'active' && claim.resource === payload.item,
      );
      if (new Set(matches.map((claim) => claim.type)).size > 1) {
        return this.diagnostic('ambiguous-extraction');
      }
      const claim = matches[0];
      if (!claim) return;
      claim.quantity = addDecimal(claim.quantity, payload.quantity);
      if (payload.ttValue !== undefined)
        claim.tt = addDecimal(claim.tt, payload.ttValue);
      this.lastExtracted = claim.id;
      return { kind: 'extracted', claimId: claim.id };
    }

    if (event.category === 'claims' && event.type === 'claim-found') {
      const payload = (event as Extract<ClaimEvent, { type: 'claim-found' }>)
        .payload;
      const type = this.pendingDeed;
      this.pendingDeed = undefined;
      if (!type || type === 'ambiguous')
        return this.diagnostic('unmatched-claim');
      const claim: TrackedClaim = {
        id: crypto.randomUUID(),
        resource: payload.resource,
        type,
        timestamp: payload.timestamp,
        status: 'active',
        quantity: '0',
        tt: '0',
      };
      this.active.push(claim);
      return { kind: 'found', claim: { ...claim } };
    }

    this.pendingDeed = undefined;
    if (event.category === 'claims' && event.type === 'claim-depleted') {
      const claim = this.active.find(
        (claim) => claim.id === this.lastExtracted,
      );
      this.lastExtracted = undefined;
      if (!claim) return this.diagnostic('unmatched-depletion');
      claim.status = 'finalizing';
      return { kind: 'depleted', claim: { ...claim } };
    }
    return undefined;
  }

  /** Link a local claim, including one awaiting finalization, to its creation response ID. */
  bindPersistedId(id: string, persistedId: string): void {
    const claim = this.active.find((entry) => entry.id === id);
    if (claim) claim.persistedId = persistedId;
  }

  /** Move a pending depletion to the finalized collection after confirmation. */
  confirmDepletion(id: string): void {
    const index = this.active.findIndex(
      (claim) => claim.id === id && claim.status === 'finalizing',
    );
    if (index < 0) return;
    const [claim] = this.active.splice(index, 1);
    this.finalized.push({ ...claim, status: 'depleted' });
  }

  /** Record an unresolvable correlation and return it for the caller. */
  private diagnostic(reason: string): ClaimResult {
    this.diagnostics.push(reason);
    return { kind: 'diagnostic', reason };
  }
}
