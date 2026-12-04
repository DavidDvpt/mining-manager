/** Format an API date for the running transaction list in the active locale. */
export function formatTransactionDate(value: string, locale: string): string {
  return new Date(value).toLocaleDateString(locale);
}
