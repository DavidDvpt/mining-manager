import { useQueries } from '@tanstack/react-query';
import {
  getGetApiV1LotsItemIdQueryOptions,
  useGetApiV1Enhancers,
} from '@/api/generated/miningManagerAPI';

/** Load the enhancer catalogue and available stock for selection in mining forms. */
export function useMiningEnhancerInventory() {
  const catalogue = useGetApiV1Enhancers();
  const enhancers = catalogue.data ?? [];
  const stockQueries = useQueries({
    queries: enhancers.map(({ id }) => getGetApiV1LotsItemIdQueryOptions(id)),
  });
  return {
    enhancers,
    stock: Object.fromEntries(
      enhancers.map(({ id }, index) => [
        id,
        stockQueries[index]?.data?.totalQuantity ?? 0,
      ]),
    ),
    isPending:
      catalogue.isPending || stockQueries.some(({ isPending }) => isPending),
    isError: catalogue.isError || stockQueries.some(({ isError }) => isError),
  };
}
