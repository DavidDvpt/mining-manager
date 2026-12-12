import type {
  ItemSummaryResponse,
  MiningProducedLineResponse,
} from '@/api/generated/model';

export type RefinageValues = {
  recipeId: string;
  refinerId: string;
  quantity: number;
};

export type RefinageScope =
  | { kind: 'stock' }
  | {
      kind: 'mining';
      sessionId: string;
      sourceLineId: string;
      lines: MiningProducedLineResponse[];
    };

export type RefinageProps = {
  originId: string;
  scope: RefinageScope;
  onCancel: () => void;
};

export type RefinageRefinerChoice = {
  id: string;
  item: Pick<ItemSummaryResponse, 'id' | 'imgId' | 'name'>;
};
