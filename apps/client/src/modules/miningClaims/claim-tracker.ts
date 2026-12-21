import type { ChatEvent, ClaimEvent, ReceivedItemEvent } from '@em-app/workers';

import type { ClaimResult, TrackedClaim } from './miningClaims.types';
import { addDecimal } from '@/shared/utils/numbers';

/** Track ordered chat events and return claim transitions without UI or persistence effects. */
export class ClaimTracker {
  readonly active: TrackedClaim[] = [];
  /** Catalogue type of each mining resource, by name. */
  readonly types = new Map<string, TrackedClaim['type']>();
  /** Local ID of the claim that received the last extraction. */
  lastExtracted?: string;

  /** Apply one parsed event and freeze depleted totals until the caller confirms finalization. */
  process(event: ChatEvent): ClaimResult | undefined {
    if (event.category === 'receivedItems' && event.type === 'item-received') {
      const payload = (event as ReceivedItemEvent).payload;
      const claim = this.active.find(
        (claim) => claim.status === 'active' && claim.resource === payload.item,
      );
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
      const claim: TrackedClaim = {
        id: crypto.randomUUID(),
        resource: payload.resource,
        type: this.types.get(payload.resource),
        timestamp: payload.timestamp,
        status: 'active',
        quantity: '0',
        tt: '0',
      };
      this.active.push(claim);
      return { kind: 'found', claim: { ...claim } };
    }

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

  /** Retire a pending depletion once the server confirmed it. */
  confirmDepletion(id: string): void {
    const index = this.active.findIndex(
      (claim) => claim.id === id && claim.status === 'finalizing',
    );
    if (index >= 0) this.active.splice(index, 1);
  }

  /** Report an event that cannot be correlated to a single claim. */
  private diagnostic(reason: string): ClaimResult {
    return { kind: 'diagnostic', reason };
  }
}
