import type { TransactionLot } from '@/shared/types/modal';

/** Accept only active, unreserved single-instance lots belonging to the URL item. */
export function isAvailableInstanceLot(
  lot: TransactionLot,
  itemId: string,
): boolean {
  return (
    lot.item.id === itemId &&
    lot.isActive &&
    lot.qty === 1 &&
    lot.reserved === 0
  );
}
