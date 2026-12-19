import {
  getGetApiV1LotsUnstackableItemItemIdQueryKey,
  useGetApiV1LotsUnstackableItemItemId,
} from '@/api/generated/miningManagerAPI';
import {
  Navigate,
  useNavigate,
  useSearchParams,
  useParams,
  useOutletContext,
} from 'react-router-dom';
import { useTransactionItem } from '@/shared/hooks';
import { TransactionRouteStatus } from '@/shared/components/modal/TransactionRouteStatus';
import { ItemChoiceModal } from '@/shared/components/modal/itemChoiceModal/ItemChoiceModal';
import { isAvailableInstanceLot } from '@/shared/utils/isAvailableInstanceLot';
import type { ItemKind } from '@/shared/types/listItem';
import { StockMovement } from './StockMovement';

export function SellStockMovement({
  isChoosing = false,
}: {
  isChoosing?: boolean;
}): import('react').JSX.Element {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();

  const { id = '' } = useParams();

  const { kind } = useOutletContext<{ kind: ItemKind }>();

  const { item, isLoading, isError } = useTransactionItem(id, kind);
  const requestedLotId = searchParams.get('lotId');
  const isStackable = Boolean(item?.details.isStackable);

  const lotsQuery = useGetApiV1LotsUnstackableItemItemId(id, {
    query: {
      queryKey: getGetApiV1LotsUnstackableItemItemIdQueryKey(id),
      enabled: Boolean(item) && !isStackable,
    },
  });

  const close = (): void => navigate(isChoosing ? '../../..' : '../..');

  if (isLoading || isError || !item)
    return <TransactionRouteStatus loading={isLoading} onClose={close} />;
  if (isStackable) {
    if (requestedLotId) return <TransactionRouteStatus onClose={close} />;
    if (isChoosing) return <Navigate to=".." replace />;
    return (
      <StockMovement
        input={{ action: 'sell', itemId: id }}
        kind={kind}
        onClose={close}
      />
    );
  }
  if (lotsQuery.isLoading || lotsQuery.isError)
    return (
      <TransactionRouteStatus loading={lotsQuery.isLoading} onClose={close} />
    );
  const availableLots = (lotsQuery.data ?? []).filter((lot) =>
    isAvailableInstanceLot(lot, id),
  );
  if ((isChoosing || !requestedLotId) && availableLots.length === 1) {
    return (
      <Navigate
        to={`${isChoosing ? '..' : ''}?lotId=${encodeURIComponent(availableLots[0].id)}`}
        replace
      />
    );
  }
  if (isChoosing)
    return (
      <ItemChoiceModal
        item={item}
        lots={availableLots}
        onCancel={close}
        onConfirm={(lotId) => navigate(`..?lotId=${encodeURIComponent(lotId)}`)}
      />
    );
  if (!requestedLotId) return <Navigate to="item-choice" replace />;
  const lot = availableLots.find(
    (candidate) => candidate.id === requestedLotId,
  );
  if (!lot) return <TransactionRouteStatus onClose={close} />;

  return (
    <StockMovement
      input={{ action: 'sell', lot }}
      kind={kind}
      onClose={close}
    />
  );
}
