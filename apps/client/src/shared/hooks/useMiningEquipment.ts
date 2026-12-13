import {
  useGetApiV1FindersLots,
  getGetApiV1FindersLotsQueryKey,
  useGetApiV1ExcavatorsLots,
  getGetApiV1ExcavatorsLotsQueryKey,
  useGetApiV1FinderAmplifiersLots,
  getGetApiV1FinderAmplifiersLotsQueryKey,
} from '@/api/generated/miningManagerAPI';
import { useMiningEnhancerInventory } from './useMiningEnhancerInventory';
import type { MiningEquipment } from '../types';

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
  const excavatorGroups = Object.values(excavatorInventory.data ?? {});
  const amplifierGroups = Object.values(amplifierInventory.data ?? {});
  const lots = [
    ...finderGroups.flat(),
    ...amplifierGroups.flat(),
    ...excavatorGroups.flat(),
  ].filter((lot) => lot.isActive && lot.qty > lot.reserved);

  const queries = [
    finderInventory,
    excavatorInventory,
    amplifierInventory,
    enhancerInventory,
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
    lots,
    enhancerStock: enhancerInventory.stock,
    toolPurchasePrices: Object.fromEntries(
      lots.flatMap((lot) =>
        lot.purchaseTt != null && lot.purchaseTtc != null
          ? [
              [
                lot.id,
                { tt: Number(lot.purchaseTt), ttc: Number(lot.purchaseTtc) },
              ],
            ]
          : [],
      ),
    ),
  };
  return {
    equipment,
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
  };
}
