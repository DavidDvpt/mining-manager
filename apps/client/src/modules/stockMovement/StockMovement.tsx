import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getApiV1LotsItemItemIdStock,
  getApiV1LotsUnstackableItemItemId,
  getGetApiV1LotsItemItemIdStockQueryKey,
  getGetApiV1LotsItemIdQueryKey,
  getGetApiV1LotsUnstackableItemItemIdQueryKey,
  getGetApiV1LotsUnstackableLotIdQueryKey,
  getGetApiV1StorageMaterialStockQueryKey,
  getGetApiV1StorageMaterialMaterialIdStockQueryKey,
  getGetApiV1FindersStockQueryKey,
  getGetApiV1ExcavatorsStockQueryKey,
  getGetApiV1RefinersStockQueryKey,
  getGetApiV1FinderAmplifiersStockQueryKey,
  getGetApiV1EnhancersStockQueryKey,
  getGetApiV1TransactionRunningQueryKey,
  useGetApiV1LotsItemItemIdStock,
  usePostApiV1TransactionBuyStackable,
  usePostApiV1TransactionBuyUnstackable,
  usePostApiV1TransactionSellStackable,
  usePostApiV1TransactionSellUnstackable,
} from '@/api/generated/miningManagerAPI';
import { useTransactionItem } from '@/shared/hooks';
import { useTranslations } from '@/i18n/useTranslations';
import type { ItemKind } from '@/shared/types/listItem';
import { isAvailableInstanceLot } from '@/shared/utils/isAvailableInstanceLot';
import { TransactionRouteStatus } from '@/shared/components/modal/TransactionRouteStatus';
import { TransactionModal } from './TransactionModal';
import { getItemCategory } from '@/shared/utils/getItemCategory';
import type {
  StockMovementInput,
  StockMovementItem,
  TransactionFormValues,
} from './types';

export function StockMovement({
  input,
  kind,
  onClose,
}: {
  input: StockMovementInput;
  kind: ItemKind;
  onClose: () => void;
}): import('react').JSX.Element {
  const { t } = useTranslations();
  const itemId = input.lot?.item.id ?? input.itemId ?? '';
  const invalidInput =
    !itemId ||
    (input.lot !== undefined &&
      (input.itemId !== undefined || input.action !== 'sell'));

  const { item, isLoading, isError } = useTransactionItem(itemId, kind);

  const stockQuery = useGetApiV1LotsItemItemIdStock(itemId, {
    query: {
      queryKey: getGetApiV1LotsItemItemIdStockQueryKey(itemId),
      enabled: !invalidInput && Boolean(item),
    },
  });

  const queryClient = useQueryClient();

  const buyStackable = usePostApiV1TransactionBuyStackable();

  const buyUnstackable = usePostApiV1TransactionBuyUnstackable();

  const sellStackable = usePostApiV1TransactionSellStackable();

  const sellUnstackable = usePostApiV1TransactionSellUnstackable();

  const stock = stockQuery.data;
  const enrichedItem = useMemo<StockMovementItem | null>(
    () => (item && stock ? { ...item, ...stock } : null),
    [item, stock],
  );

  const isStackable = Boolean(item?.details.isStackable);
  const lot = input.lot;
  const available = stock ? stock.totalQuantity - stock.reservedQuantity : 0;

  const submit = async (values: TransactionFormValues): Promise<void> => {
    if (!item) return;
    const { quantity, tt, fee, ttc, type_detail, purchase_quantity } = values;
    const transactionKind = getItemCategory(item);
    const amounts = { tt, fee, ttc, type_detail };

    if (input.action === 'buy') {
      if (isStackable) {
        await buyStackable.mutateAsync({
          data: {
            quantity,
            item_id: itemId,
            kind: transactionKind,
            fee,
            ttc,
            type_detail,
          },
        });
      } else {
        await buyUnstackable.mutateAsync({
          data: {
            ...amounts,
            quantity: 1,
            purchase_quantity,
            item_id: itemId,
            kind: transactionKind,
          },
        });
      }
    } else if (isStackable) {
      const fresh = await getApiV1LotsItemItemIdStock(itemId);
      if (quantity > fresh.totalQuantity - fresh.reservedQuantity) {
        throw new Error(t('TRANSACTIONS.QUANTITY_EXCEEDS_STOCK'));
      }
      await sellStackable.mutateAsync({
        data: { ...amounts, quantity, item_id: itemId },
      });
    } else {
      const freshLots = await getApiV1LotsUnstackableItemItemId(itemId);
      if (
        !lot ||
        !freshLots.some(
          (candidate) =>
            candidate.id === lot.id &&
            isAvailableInstanceLot(candidate, itemId),
        )
      ) {
        throw new Error(t('TRANSACTION_MODAL.UNAVAILABLE'));
      }
      if (tt > (item.tt ?? 0))
        throw new Error(t('TRANSACTIONS.TT_EXCEEDS_BASE'));
      await sellUnstackable.mutateAsync({
        data: { ...amounts, quantity: 1, lot_id: lot.id },
      });
    }

    const keys = [
      getGetApiV1LotsItemItemIdStockQueryKey(itemId),
      getGetApiV1LotsItemIdQueryKey(itemId),
      getGetApiV1LotsUnstackableItemItemIdQueryKey(itemId),
      getGetApiV1TransactionRunningQueryKey(),
      ...(transactionKind === 'material'
        ? [
            getGetApiV1StorageMaterialStockQueryKey(),
            getGetApiV1StorageMaterialMaterialIdStockQueryKey(itemId),
          ]
        : transactionKind === 'enhancer'
          ? [getGetApiV1EnhancersStockQueryKey()]
          : [
              getGetApiV1FindersStockQueryKey(),
              getGetApiV1ExcavatorsStockQueryKey(),
              getGetApiV1RefinersStockQueryKey(),
              getGetApiV1FinderAmplifiersStockQueryKey(),
            ]),
      ...(lot ? [getGetApiV1LotsUnstackableLotIdQueryKey(lot.id)] : []),
    ];
    await Promise.all(
      keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
    onClose();
  };

  if (invalidInput || !enrichedItem) {
    return (
      <TransactionRouteStatus
        loading={
          !invalidInput &&
          !isError &&
          !stockQuery.isError &&
          (isLoading || stockQuery.isLoading)
        }
        onClose={onClose}
      />
    );
  }
  if (
    input.action === 'sell' &&
    (isStackable ? Boolean(lot) : !lot || !isAvailableInstanceLot(lot, itemId))
  ) {
    return <TransactionRouteStatus onClose={onClose} />;
  }

  return input.action === 'buy' ? (
    <TransactionModal
      item={enrichedItem}
      stock={available}
      action="buy"
      onSubmit={submit}
      onClose={onClose}
    />
  ) : (
    <TransactionModal
      item={enrichedItem}
      stock={available}
      action="sell"
      lot={lot}
      onSubmit={submit}
      onClose={onClose}
    />
  );
}
