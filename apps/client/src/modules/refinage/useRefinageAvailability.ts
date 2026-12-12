import { useCallback, useMemo } from 'react';
import {
  getGetApiV1MiningSessionIdLinesQueryKey,
  getGetApiV1RefinageRecipeOriginIdQueryKey,
  getGetApiV1StorageMaterialStockQueryKey,
  useGetApiV1MiningSessionIdLines,
  useGetApiV1RefinageRecipeOriginId,
  useGetApiV1StorageMaterialStock,
} from '@/api/generated/miningManagerAPI';
import type { RefinageRecipeResponse } from '@/api/generated/model';
import type { RefinageRouteState } from '@/shared/types/refinage';
import {
  getMiningLootQuantities,
  getRefinageMaximum,
} from './refinageAvailability';

const emptyRecipes: RefinageRecipeResponse[] = [];

/** Load recipe availability within the selected inventory or mining scope. */
export function useRefinageAvailability(source: RefinageRouteState | undefined) {
  const originId =
    source?.scope === 'stock'
      ? source.itemRow.id
      : (source?.sessionLine?.itemId ?? '');
  const sessionId =
    source?.scope === 'mining' ? source.sessionLine.sessionId : '';

  const recipes = useGetApiV1RefinageRecipeOriginId(originId, {
    query: {
      queryKey: getGetApiV1RefinageRecipeOriginIdQueryKey(originId),
      enabled: !!originId,
    },
  });

  const miningLines = useGetApiV1MiningSessionIdLines(sessionId, {
    query: {
      queryKey: getGetApiV1MiningSessionIdLinesQueryKey(sessionId),
      enabled: source?.scope === 'mining',
    },
  });

  const stock = useGetApiV1StorageMaterialStock({
    query: {
      queryKey: getGetApiV1StorageMaterialStockQueryKey(),
      enabled: source?.scope === 'stock',
    },
  });

  const scope = source?.scope;
  const sourceLineId = source?.scope === 'mining' ? source.sessionLine.id : null;
  const isPending =
    recipes.isPending ||
    (scope === 'stock' ? stock.isPending : miningLines.isPending);
  const isError =
    !source || recipes.isError ||
    (scope === 'stock' ? stock.isError : miningLines.isError);

  const maxByRecipe = useMemo(() => {
    const quantities =
      scope === 'mining'
        ? getMiningLootQuantities(miningLines.data ?? [], sessionId)
        : new Map(Object.entries(stock.data ?? {}));
    const sourceAvailable =
      scope === 'stock' ||
      (miningLines.data ?? []).some(
        (line) =>
          line.id === sourceLineId &&
          line.itemId === originId &&
          line.sessionId === sessionId &&
          line.session?.endedAt === null &&
          (line.qty ?? 0) > 0,
      );

    return new Map(
      (recipes.data ?? emptyRecipes).map((recipe) => [
        recipe.id,
        !isPending && !isError && sourceAvailable
          ? getRefinageMaximum(recipe, quantities)
          : 0,
      ]),
    );
  }, [
    scope,
    miningLines.data,
    stock.data,
    sessionId,
    sourceLineId,
    originId,
    recipes.data,
    isPending,
    isError,
  ]);

  const max = useCallback(
    (recipeId: string): number => maxByRecipe.get(recipeId) ?? 0,
    [maxByRecipe],
  );

  return {
    originId,
    sessionId,
    recipes: recipes.data ?? emptyRecipes,
    isPending,
    isError,
    max,
  };
}
