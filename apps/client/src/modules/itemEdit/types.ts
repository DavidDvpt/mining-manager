import type { ReactNode } from 'react';
import type { ItemRow } from '@/shared/types/listItem';

export type ToolEditValues = {
  tier?: number;
  tt?: number;
};

export type ToolEditModalProps = {
  item: ItemRow | null;
  lotId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export type ToolEditFieldLabelProps = {
  children: ReactNode;
  range: string;
};

export type OwnedStackable = {
  id: string;
  name: string;
  imgId: number | null;
};

export type StackableEditModalProps = {
  onClose: () => void;
};

export type StockAdjustmentRequest = {
  item_id: string;
  quantity: number;
  expected_quantity: number;
};
