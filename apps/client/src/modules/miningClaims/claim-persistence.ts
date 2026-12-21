import type { ClaimResponse, SessionLootResponse } from '@/api/generated/model';
import { ApiError } from '@/lib/axios/types';
import type { ClaimTransition, TrackedClaim } from './miningClaims.types';
import { ClaimTracker } from './claim-tracker';
import {
  clearOtherDrafts,
  loadClaimDraft,
  removeClaimTotal,
  saveClaimTotal,
  type ClaimTotal,
} from './claimDraftStorage';

export type ClaimSyncFailure = {
  claim: TrackedClaim;
  reason:
    | 'catalogue'
    | 'create'
    | 'create-unknown'
    | 'deplete'
    | 'deplete-unknown'
    | 'quantity';
  retry?: () => void;
};

type ClaimWrites = {
  catalogue: () => Promise<SessionLootResponse[]>;
  create: (itemId: string) => Promise<ClaimResponse>;
  deplete: (claimId: string, quantity: number) => Promise<ClaimResponse>;
  read: (claimId: string) => Promise<ClaimResponse | undefined>;
  publish: (claim: ClaimResponse) => Promise<void>;
  onError: (failure: ClaimSyncFailure) => void;
};

type PendingClaim = {
  discovery: TrackedClaim;
  persistedId?: string;
  depletion?: { claim: TrackedClaim; notify: () => void };
  failure?: ClaimSyncFailure;
};

/** Mining type of a catalogue item; Enmatter wins when it has both, undefined when it has neither. */
function miningType(item?: SessionLootResponse): TrackedClaim['type'] {
  const types = item?.type.split('/') ?? [];
  if (types.includes('E')) return 'Enmatter';
  return types.includes('O') ? 'Ore' : undefined;
}

/** Identify API responses that definitively rejected a transactional claim write. */
function wasRejected(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.kind === 'http' &&
    [400, 401, 403, 404, 409, 422].includes(error.status)
  );
}

/** Keep ordered writes and recoverable claim state for the lifetime of a mining session. */
export class ClaimPersistence {
  readonly tracker = new ClaimTracker();
  private readonly pending = new Map<string, PendingClaim>();
  private writes = Promise.resolve();
  private initialization?: Promise<void>;

  constructor(private readonly sessionId: string) {}

  /** Load resource types and restore open server claims, with their saved totals, once before chat delivery; retain live claims and retry failed reads. */
  initialize(
    load: () => Promise<{
      claims: ClaimResponse[];
      catalogue: SessionLootResponse[];
    }>,
  ): Promise<void> {
    if (this.initialization) return this.initialization;

    this.initialization = load()
      .then(({ claims, catalogue }) => {
        clearOtherDrafts(this.sessionId);
        const draft = loadClaimDraft(this.sessionId);
        for (const item of catalogue) {
          const type = miningType(item);
          if (type) this.tracker.types.set(item.name, type);
        }

        for (const claim of [...claims].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt),
        )) {
          if (claim.depleted) {
            if (draft.totals[claim.id])
              removeClaimTotal(this.sessionId, claim.id);
            continue;
          }
          if (
            this.tracker.active.some((entry) => entry.persistedId === claim.id)
          )
            continue;

          const type = miningType(
            catalogue.find((entry) => entry.id === claim.itemId),
          );
          if (!type) continue;

          const saved = draft.totals[claim.id] as ClaimTotal | undefined;
          const discovery: TrackedClaim = {
            id: claim.id,
            persistedId: claim.id,
            resource: claim.item.name,
            type,
            status: 'active',
            quantity: saved?.quantity ?? String(claim.qty),
            tt: saved?.tt ?? claim.value ?? '0',
          };
          this.tracker.active.push(discovery);
          this.pending.set(discovery.id, { discovery, persistedId: claim.id });
          if (draft.lastClaimId === claim.id)
            this.tracker.lastExtracted = discovery.id;
        }
      })
      .catch((error: unknown) => {
        this.initialization = undefined;
        throw error;
      });

    return this.initialization;
  }

  /** Save the claim of the last extraction so that a reload resumes its count. */
  saveCount(): void {
    const { active, lastExtracted } = this.tracker;
    const claim = active.find((entry) => entry.id === lastExtracted);
    if (claim?.persistedId)
      saveClaimTotal(this.sessionId, claim.persistedId, claim, true);
  }

  /** Stop following open claims that the user closed by hand. */
  retireDepleted(claims: ClaimResponse[]): void {
    const depleted = new Set(
      claims.filter((claim) => claim.depleted).map((claim) => claim.id),
    );
    for (const claim of [...this.tracker.active]) {
      if (claim.status !== 'active' || !claim.persistedId) continue;
      if (!depleted.has(claim.persistedId)) continue;
      this.tracker.active.splice(this.tracker.active.indexOf(claim), 1);
      this.pending.delete(claim.id);
      removeClaimTotal(this.sessionId, claim.persistedId);
    }
  }

  /** Queue claim transitions in event order and accept only one depletion per pending claim. */
  persist(
    transition: ClaimTransition,
    api: ClaimWrites,
    notify: () => void,
  ): void {
    const { claim } = transition;
    if (transition.kind === 'found') {
      const job = { discovery: claim };
      this.pending.set(claim.id, job);
      this.enqueue(() => this.create(job, api));
    } else {
      const job = this.pending.get(claim.id);
      if (!job || job.depletion) return;
      job.depletion = { claim, notify };
      this.enqueue(() => this.deplete(job, api));
    }
  }

  /** Serialize writes while allowing a handled failure to leave other claims independent. */
  private enqueue(operation: () => Promise<void>): void {
    this.writes = this.writes.then(operation);
  }

  /** Resolve the exact catalogue item and bind the returned ID to this discovery. */
  private async create(job: PendingClaim, api: ClaimWrites): Promise<void> {
    const { discovery } = job;
    const items = await api.catalogue().catch(() => undefined);
    const matches = items?.filter(
      (item) => item.name === discovery.resource && miningType(item),
    );

    /** Resume creation and any depletion already received for this same claim. */
    const retry = async () => {
      await this.create(job, api);
      await this.deplete(job, api);
    };

    if (matches?.length !== 1) {
      this.fail(job, api, 'catalogue', retry);
      return;
    }

    let response: ClaimResponse;
    try {
      response = await api.create(matches[0].id);
    } catch (error) {
      if (wasRejected(error)) this.fail(job, api, 'create', retry);
      else this.fail(job, api, 'create-unknown');
      return;
    }

    job.persistedId = response.id;
    this.tracker.bindPersistedId(discovery.id, response.id);

    // Extractions received before the server ID was known are only saved now.
    const claim = this.tracker.active.find(
      (entry) => entry.id === discovery.id,
    );
    if (claim && claim.quantity !== '0')
      saveClaimTotal(
        this.sessionId,
        response.id,
        claim,
        this.tracker.lastExtracted === claim.id,
      );
  }

  /** Set the absolute extracted quantity on the known ID and retain totals on failure. */
  private async deplete(job: PendingClaim, api: ClaimWrites): Promise<void> {
    const { depletion, persistedId } = job;
    if (!depletion || !persistedId || job.failure) return;

    const quantity = Number(depletion.claim.quantity);
    if (
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > 2_147_483_647
    ) {
      this.fail(job, api, 'quantity');
      return;
    }

    try {
      await api.deplete(persistedId, quantity);
    } catch (error) {
      if (wasRejected(error)) {
        this.fail(job, api, 'deplete', () => this.deplete(job, api));
      } else {
        this.fail(job, api, 'deplete-unknown', () =>
          this.verify(job, api, persistedId, quantity),
        );
      }
      return;
    }

    this.complete(job);
  }

  /** Resolve an ambiguous PATCH by reading the known ID without repeating its side effect. */
  private async verify(
    job: PendingClaim,
    api: ClaimWrites,
    persistedId: string,
    quantity: number,
  ): Promise<void> {
    const claim = await api.read(persistedId).catch(() => undefined);
    if (claim?.depleted && claim.qty === quantity) {
      await api.publish(claim);
      this.complete(job);
    } else {
      this.fail(job, api, 'deplete-unknown', () =>
        this.verify(job, api, persistedId, quantity),
      );
    }
  }

  /** Retire the in-memory claim and notify the user after its final response was published. */
  private complete(job: PendingClaim): void {
    this.tracker.confirmDepletion(job.discovery.id);
    this.pending.delete(job.discovery.id);
    if (job.persistedId) removeClaimTotal(this.sessionId, job.persistedId);
    job.depletion?.notify();
  }

  /** Retain the failed operation and offer only a duplicate-safe recovery action. */
  private fail(
    job: PendingClaim,
    api: ClaimWrites,
    reason: ClaimSyncFailure['reason'],
    operation?: () => Promise<void>,
  ): void {
    const failure: ClaimSyncFailure = {
      claim: job.depletion?.claim ?? job.discovery,
      reason,
    };
    if (operation) {
      /** Consume this recovery action once, even if the user activates it twice. */
      failure.retry = () =>
        this.enqueue(async () => {
          if (job.failure !== failure) return;
          job.failure = undefined;
          await operation();
        });
    }
    job.failure = failure;
    api.onError(failure);
  }
}
