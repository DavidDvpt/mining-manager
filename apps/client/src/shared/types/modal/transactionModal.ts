import type { ItemRow } from '../listItem';
import type { UnstackableLotResponse } from '@/api/generated/model/unstackableLotResponse';

/** Owned equipment instance; the API exposes its remaining TT as `tt`. */
export type TransactionLot = UnstackableLotResponse;

/** Normalized transaction entity passed to the shared transaction modal. */
export type TransactionItem = ItemRow & {
  ttRemaining?: number | string | null;
};

/** Supported transaction directions for the transaction modal. */
export type TransactionAction = 'buy' | 'sell';
