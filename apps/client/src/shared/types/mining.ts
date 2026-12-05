import type { ClaimTracker } from '@/pages/miningPage/current/tracker/claim-tracker';
import {
  EnhancerResponse,
  ExcavatorResponse,
  FinderAmplifierResponse,
  FinderResponse,
  UnstackableLotResponse,
} from '@/api/generated/model';

/** Supported mining resource search modes. */
export type MiningSearchType = 'E' | 'O' | 'OE';

/** Values collected by the mining-session configuration form. */
export type MiningSessionFormValues = {
  clicks: number;
  searchType: MiningSearchType;
  planet: string;
  zone: string;
  finderLotIds: string[];
  amplifierItemId: string;
  excavatorLotIds: string[];
  excavatorEnhancers: Record<string, string>;
  enhancers: Record<string, string>;
};

export type MiningEquipment = {
  finders: FinderResponse[];
  excavators: ExcavatorResponse[];
  amplifiers: FinderAmplifierResponse[];
  enhancers: EnhancerResponse[];
  lots: UnstackableLotResponse[];
  enhancerStock: Record<string, number>;
  finderPurchasePrices?: Record<string, { tt: number; ttc: number }>;
};

/** Tracker settings request passed to the current mining route. */
export type MiningOutletContext = {
  claimTracker?: ClaimTracker;
  trackerRequested: boolean;
  onTrackerRequestHandled: () => void;
  trackerRunning: boolean;
  onTrackerRunningChange: (running: boolean) => void;
  trackerToggleRequested: boolean;
  onTrackerToggleHandled: () => void;
  trackerHelpRequested: boolean;
  onTrackerHelpHandled: () => void;
};
