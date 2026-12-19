import type { ItemRow } from '@/shared/types/listItem';

/** Return whether the selected tool supports tier editing. */
export function shouldShowTier(item: ItemRow | null): boolean {
  return item?.kind === 'finder' || item?.kind === 'excavator';
}

/** Return whether the selected unlimited tool supports TT editing. */
export function shouldShowTt(item: ItemRow | null): boolean {
  return (
    item !== null &&
    !item.details.isLimited &&
    (item.kind === 'finder' ||
      item.kind === 'excavator' ||
      item.kind === 'refiner' ||
      item.kind === 'finder-amplifier')
  );
}

