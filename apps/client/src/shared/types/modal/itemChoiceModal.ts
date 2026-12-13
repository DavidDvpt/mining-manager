import type { TransactionItem, TransactionLot } from './transactionModal';

export type ChoiceValues = { lotId: string };

export type ItemChoiceModalProps = {
  item: TransactionItem;
  lots: TransactionLot[];
  onCancel: () => void;
  onConfirm: (lotId: string) => void;
};

export type ChoiceButtonsProps = Pick<
  ItemChoiceModalProps,
  'lots' | 'onCancel'
>;
