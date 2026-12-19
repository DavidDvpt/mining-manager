import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import type { ItemKind } from '@/shared/types/listItem';
import { StockMovement } from '@/modules/stockMovement/StockMovement';

function BuyTransactionRoute(): import('react').JSX.Element {
  const navigate = useNavigate();

  const { id = '' } = useParams();

  const { kind } = useOutletContext<{ kind: ItemKind }>();

  return (
    <StockMovement
      input={{ action: 'buy', itemId: id }}
      kind={kind}
      onClose={() => navigate('../..')}
    />
  );
}

export default BuyTransactionRoute;
