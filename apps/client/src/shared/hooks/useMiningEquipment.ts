
import {
  useGetApiV1FindersLots,
  getGetApiV1FindersLotsQueryKey,
  useGetApiV1ExcavatorsLots,
  getGetApiV1ExcavatorsLotsQueryKey,
  useGetApiV1FinderAmplifiersLots,
  getGetApiV1FinderAmplifiersLotsQueryKey,
  getGetApiV1ValuationsFinderFinderIdLotsQueryOptions,
} from '@/api/generated/miningManagerAPI';
import { useQueries } from '@tanstack/react-query';
import { useMiningEnhancerInventory } from './useMiningEnhancerInventory';
import { MiningEquipment } from '../types';



/** Load available lots grouped by model for each tool category, along with enhancer stocks. */
export function useMiningEquipment() {
  const finderInventory = useGetApiV1FindersLots({
    query: { queryKey: getGetApiV1FindersLotsQueryKey(), staleTime: 0 },
  });
  const excavatorInventory = useGetApiV1ExcavatorsLots({
    query: { queryKey: getGetApiV1ExcavatorsLotsQueryKey(), staleTime: 0 },
  });
  const amplifierInventory = useGetApiV1FinderAmplifiersLots({
    query: {
      queryKey: getGetApiV1FinderAmplifiersLotsQueryKey(),
      staleTime: 0,
    },
  });
  const enhancerInventory = useMiningEnhancerInventory();
  const finderGroups = Object.values(finderInventory.data ?? {});
  const finderIds = finderGroups.flatMap((group) => group[0] ? [group[0].item.id] : []);
  const finderValuations = useQueries({
    queries: finderIds.map((id) => getGetApiV1ValuationsFinderFinderIdLotsQueryOptions(id)),
  });
  const excavatorGroups = Object.values(excavatorInventory.data ?? {});
  const amplifierGroups = Object.values(amplifierInventory.data ?? {});
  const queries = [
    finderInventory,
    excavatorInventory,
    amplifierInventory,
    enhancerInventory,
    ...finderValuations,
  ];
  const equipment: MiningEquipment = {
    finders: finderGroups.flatMap((group) => (group[0] ? [group[0].item] : [])),
    excavators: excavatorGroups.flatMap((group) =>
      group[0] ? [group[0].item] : [],
    ),
    amplifiers: amplifierGroups.flatMap((group) =>
      group[0] ? [group[0].item] : [],
    ),
    enhancers: enhancerInventory.enhancers,
    lots: [
      ...finderGroups.flat(),
      ...amplifierGroups.flat(),
      ...excavatorGroups.flat(),
    ].filter((lot) => lot.isActive && lot.qty > lot.reserved),
    enhancerStock: enhancerInventory.stock,
    finderPurchasePrices: Object.fromEntries(
      finderValuations.flatMap((query) => (query.data?.lots ?? []).map((lot) => [
        lot.lotId,
        { tt: Number(lot.originTt), ttc: Number(lot.originTtc) },
      ])),
    ),
  };
  return {
    equipment,
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
  };
}
