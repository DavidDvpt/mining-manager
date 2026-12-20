import type { ReactNode } from 'react';
import { valueOrDash } from '../../utils/string';

type TextCellProps = {
  value: unknown;
  format?: (value: unknown) => ReactNode;
};

/** Render a plain text cell, or delegate to a column formatter. */
export function TextCell({ value, format }: TextCellProps): ReactNode {
  return format ? format(value) : valueOrDash(value);
}

export default TextCell;
