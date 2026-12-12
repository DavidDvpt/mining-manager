import type {
  ItemSummaryResponse,
  MiningProducedLineResponse,
} from '@/api/generated/model';
import type { ItemRow } from './listItem';

export type RefinageValues = {
  recipeId: string;
  refinerId: string;
  quantity: number;
};

export type RefinageRouteState =
  | { scope: 'stock'; itemRow: ItemRow; sessionLine?: never }
  | { scope: 'mining'; sessionLine: MiningProducedLineResponse; itemRow?: never };

export type RefinageProps = {
  source: RefinageRouteState;
  onCancel: () => void;
};

export type RefinageRefinerChoice = {
  id: string;
  item: Pick<ItemSummaryResponse, 'id' | 'imgId' | 'name'>;
};
