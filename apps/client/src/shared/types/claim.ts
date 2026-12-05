export type TrackedClaim = {
  id: string;
  resource: string;
  type: 'Ore' | 'Enmatter';
  timestamp?: string;
  status: 'active' | 'depleted';
  quantity: string;
  tt: string;
};

export type ClaimResult =
  | { kind: 'found'; claim: TrackedClaim }
  | { kind: 'depleted'; claim: TrackedClaim }
  | { kind: 'diagnostic'; reason: string };

