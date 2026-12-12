import type {
  MiningProducedLineResponse,
  RefinageRecipeResponse,
} from '@/api/generated/model';

/** Sum positive loot quantities by item for the specified open mining session. */
export function getMiningLootQuantities(
  lines: readonly MiningProducedLineResponse[],
  sessionId: string,
): Map<string, number> {
  const quantities = new Map<string, number>();
  for (const { itemId, sessionId: lineSessionId, session, qty } of lines) {
    if (
      itemId &&
      lineSessionId === sessionId &&
      session?.endedAt === null &&
      qty &&
      qty > 0
    ) {
      quantities.set(itemId, (quantities.get(itemId) ?? 0) + qty);
    }
  }
  return quantities;
}

/** Calculate whole recipe outputs from available ingredients, combining repeated requirements. */
export function getRefinageMaximum(
  recipe: RefinageRecipeResponse,
  quantities: ReadonlyMap<string, number>,
): number {
  const requirements = new Map<string, number>();
  for (const { itemId, quantity } of recipe.requirements ?? []) {
    if (quantity <= 0) return 0;
    requirements.set(itemId, (requirements.get(itemId) ?? 0) + quantity);
  }

  return requirements.size
    ? Math.min(
        ...Array.from(requirements, ([itemId, needed]) =>
          Math.floor((quantities.get(itemId) ?? 0) / needed),
        ),
      )
    : 0;
}
