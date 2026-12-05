import { useNavigate } from 'react-router-dom';
import { useTransactionItem } from '@/shared/hooks';
import { TransactionRouteStatus } from './TransactionRouteStatus';
import { RefinageModal } from '@/shared/components/modal/refinage';

/** Resolve a material and open its stock-refinement modal. */
export function RefinageRoute(): import('react').JSX.Element {
  const navigate = useNavigate();
  const { item, isLoading, isError } = useTransactionItem();
  const close = (): void => navigate('../..');

  if (isLoading || isError || !item) {
    return <TransactionRouteStatus loading={isLoading} onClose={close} />;
  }
  return (
    <RefinageModal
      originId={item.id}
      scope={{ kind: 'stock' }}
      onCancel={close}
    />
  );
}

export default RefinageRoute;
