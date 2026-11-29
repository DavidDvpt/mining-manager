import { MiningSessionListResponse } from '@/api/generated/model';

export type MiningSessionRow = {
  id: string;
  session?: MiningSessionListResponse;
  costTt: number;
  costTtc: number;
  gainTt: number;
  gainTtc: number;
};
