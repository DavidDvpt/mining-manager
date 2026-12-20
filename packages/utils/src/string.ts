/** Convert a string to a lowercase, single-hyphen slug. */
export function toSlug(value: string): string {
  if (!value) return '';

  return value.toLowerCase().replace(' ', '-');
}

/** Convert a nullable value to its display text, using a dash when it is empty. */
export function valueOrDash(value: unknown): string {
  return value === null || value === undefined || value === ''
    ? '—'
    : String(value);
}
