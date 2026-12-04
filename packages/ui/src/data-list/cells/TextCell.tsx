import type { ReactNode } from 'react';
import { toDisplay } from '../data-list.utils';

type TextCellProps = {
  value: unknown;
  format?: (value: unknown) => ReactNode;
};

/** Render a plain text cell, or delegate to a column formatter. */
export function TextCell({ value, format }: TextCellProps): ReactNode {
  return format ? format(value) : toDisplay(value);
}

export default TextCell;
