import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  getGetApiV1LotsUnstackableItemItemIdQueryKey,
  useGetApiV1LotsUnstackableItemItemId,
} from '@/api/generated/miningManagerAPI';
import { ToolEditModal } from '@/shared/components/modal/toolEdit';
import { ItemChoiceModal } from '@/shared/components/modal/itemChoiceModal/ItemChoiceModal';
import { isAvailableInstanceLot } from '@/shared/utils/isAvailableInstanceLot';
import { TransactionRouteStatus } from '@/shared/components/modal/TransactionRouteStatus';
import { useTransactionItem } from '@/shared/hooks';

/** Select an available lot by URL before editing, and return to the catalogue on close. */
function ToolEditRoute({
  isChoosing = false,
}: {
  isChoosing?: boolean;
}): import('react').JSX.Element {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { item, isLoading, isError } = useTransactionItem();
  const itemId = item?.id ?? '';
  const requestedLotId = searchParams.get('lotId');
  const lotsQuery = useGetApiV1LotsUnstackableItemItemId(itemId, {
    query: {
      queryKey: getGetApiV1LotsUnstackableItemItemIdQueryKey(itemId),
      enabled: Boolean(item),
    },
  });

  /** Return to the current item category when editing finishes or is cancelled. */
  const close = (): void => navigate(isChoosing ? '../../..' : '../..');

  if (isLoading || isError || !item)
    return <TransactionRouteStatus loading={isLoading} onClose={close} />;
  if (lotsQuery.isLoading || lotsQuery.isError)
    return (
      <TransactionRouteStatus loading={lotsQuery.isLoading} onClose={close} />
    );

  const availableLots = (lotsQuery.data ?? []).filter((lot) =>
    isAvailableInstanceLot(lot, itemId),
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
        onConfirm={(lotId): void =>
          navigate(`..?lotId=${encodeURIComponent(lotId)}`)
        }
      />
    );
  if (!requestedLotId) return <Navigate to="item-choice" replace />;
  if (!availableLots.some((lot) => lot.id === requestedLotId))
    return <TransactionRouteStatus onClose={close} />;

  return (
    <ToolEditModal
      item={item}
      lotId={requestedLotId}
      open
      onOpenChange={(open): void => {
        if (!open) close();
      }}
    />
  );
}

export default ToolEditRoute;
