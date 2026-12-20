/** Format a date in the active locale. */
export function formatDate(value: string | Date, locale?: string): string {
  return new Date(value).toLocaleDateString(locale);
}
