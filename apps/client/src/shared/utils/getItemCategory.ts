import type { ItemRow } from '@/shared/types';

export type ItemCategory = 'tool' | 'enhancer' | 'material';

/** Convert a catalogue item kind to the API transaction category. */
export function getItemCategory(item: ItemRow): ItemCategory {
  if (item.kind === 'material') return 'material';
  if (item.kind.includes('enhancer')) return 'enhancer';
  return 'tool';
}
