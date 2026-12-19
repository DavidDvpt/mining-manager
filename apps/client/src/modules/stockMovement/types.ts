import type { TransactionItem, TransactionLot } from '@/shared/types/modal';
import type { CreateStackableBuyRequestTypeDetail } from '@/api/generated/model/createStackableBuyRequestTypeDetail';

export type StockMovementInput =
  | { action: 'buy'; itemId: string; lot?: never }
  | { action: 'sell'; itemId: string; lot?: never }
  | { action: 'sell'; lot: TransactionLot; itemId?: never };

export type StockMovementItem = TransactionItem & {
  totalQuantity: number;
  reservedQuantity: number;
};

/** Values submitted by the transaction modal pricing form. */
export type TransactionFormValues = {
  quantity: number;
  tt: number;
  fee: number;
  ttc: number;
  type_detail: CreateStackableBuyRequestTypeDetail;
  purchase_quantity: number;
  autoCompute: boolean;
};

/** Props required to render and submit the transaction modal. */
export type TransactionModalProps = {
  item: TransactionItem;
  onClose: () => void;
  onSubmit: (values: TransactionFormValues) => Promise<void>;
  stock?: number;
} & ({ action: 'buy'; lot?: never } | { action: 'sell'; lot?: TransactionLot });
