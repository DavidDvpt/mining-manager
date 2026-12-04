/** Convert a nullable item detail to its display value, or a dash. */
export function valueOrDash(value: unknown): string {
  return value === null || value === undefined || value === ''
    ? '—'
    : String(value);
}
