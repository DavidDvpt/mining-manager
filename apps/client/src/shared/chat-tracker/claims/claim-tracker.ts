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
  private sequence = 0;

  /** Apply one parsed event and return a transition or diagnostic when applicable. */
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
        (claim) => claim.resource === payload.item,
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
      return;
    }

    if (event.category === 'claims' && event.type === 'claim-found') {
      const payload = (event as Extract<ClaimEvent, { type: 'claim-found' }>)
        .payload;
      const type = this.pendingDeed;
      this.pendingDeed = undefined;
      if (!type || type === 'ambiguous')
        return this.diagnostic('unmatched-claim');
      const claim: TrackedClaim = {
        id: String(++this.sequence),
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
      const index = this.active.findIndex(
        (claim) => claim.id === this.lastExtracted,
      );
      this.lastExtracted = undefined;
      if (index < 0) return this.diagnostic('unmatched-depletion');
      const [claim] = this.active.splice(index, 1);
      const finalized: TrackedClaim = { ...claim, status: 'depleted' };
      this.finalized.push(finalized);
      return { kind: 'depleted', claim: finalized };
    }
    return undefined;
  }

  /** Record an unresolvable correlation and return it for the caller. */
  private diagnostic(reason: string): ClaimResult {
    this.diagnostics.push(reason);
    return { kind: 'diagnostic', reason };
  }
}
