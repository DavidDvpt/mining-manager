export type TrackedClaim = {
  id: string;
  persistedId?: string;
  resource: string;
  type: 'Ore' | 'Enmatter';
  timestamp?: string;
  status: 'active' | 'finalizing' | 'depleted';
  quantity: string;
  tt: string;
};

export type ClaimTransition =
  | { kind: 'found'; claim: TrackedClaim }
  | { kind: 'depleted'; claim: TrackedClaim };

export type ClaimResult =
  | ClaimTransition
  | { kind: 'extracted'; claimId: string }
  | { kind: 'diagnostic'; reason: string };
