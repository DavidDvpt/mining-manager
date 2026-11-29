/** Classify a material by its catalogue type, keeping unrecognised resources as others. */
export const types = ['ore', 'enmatter', 'treasure', 'others'] as const;

export function classify(materialType?: string | null): {
  group: 'unrefined' | 'refined';
  type: (typeof types)[number];
} {
  const type = materialType?.toLowerCase() ?? '';
  return {
    group: type.startsWith('refined') ? 'refined' : 'unrefined',
    type: types.find((value) => type.includes(value)) ?? 'others',
  };
}
