import type { ReactNode } from 'react';
import { formatDate, valueOrDash } from '@em-app/utils';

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
    : formatDate(date, locale);
}

export default DateCell;
