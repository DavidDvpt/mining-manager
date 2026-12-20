import type { ReactNode } from 'react';
import { valueOrDash } from '../../utils/string';

type NumberCellProps = {
  value: unknown;
  locale?: string;
  format?: (value: unknown) => ReactNode;
};

/** Render a number with locale-aware grouping, or delegate to a formatter. */
export function NumberCell({
  value,
  locale,
  format,
}: NumberCellProps): ReactNode {
  if (format) return format(value);

  if (typeof value === 'number' && Number.isFinite(value)) {
    return value.toLocaleString(locale);
  }

  return valueOrDash(value);
}

export default NumberCell;
