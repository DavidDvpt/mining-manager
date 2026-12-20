import type { ReactNode } from 'react';
import { valueOrDash } from '../../utils/string';

type DateCellProps = {
  value: unknown;
  locale?: string;
  format?: (value: unknown) => ReactNode;
};

/** Render a date with locale-aware formatting, or delegate to a formatter. */
export function DateCell({ value, locale, format }: DateCellProps): ReactNode {
  if (format) return format(value);
  if (!value) return '—';

  const date = new Date(String(value));

  return Number.isNaN(date.getTime())
    ? valueOrDash(value)
    : date.toLocaleDateString(locale);
}

export default DateCell;
