import {
  useGetApiV1Enhancers,
  useGetApiV1EnhancersStock,
} from '@/api/generated/miningManagerAPI';

/** Load the enhancer catalogue and available stock for selection in mining forms. */
export function useMiningEnhancerInventory() {
  const catalogue = useGetApiV1Enhancers();
  const enhancers = catalogue.data ?? [];
  const stock = useGetApiV1EnhancersStock();
  return {
    enhancers,
    stock: stock.data ?? {},
    isPending: catalogue.isPending || stock.isPending,
    isError: catalogue.isError || stock.isError,
  };
}
