import type { ReactNode } from 'react';
import type { DataListColumn } from './data-list.types';

/** Fallback flex value used when a column does not define one. */
export const DEFAULT_COLUMN_FLEX = '1 1 0';

/** Return the flex shorthand applied to a column cell. */
export function getColumnFlex<T>(column: DataListColumn<T>): string {
  return column.flex ?? DEFAULT_COLUMN_FLEX;
}

/** Resolve a static value or a row-derived value. */
export function resolveValue<T, TValue>(
  value: TValue | ((row: T) => TValue) | undefined,
  row: T,
): TValue | undefined {
  return typeof value === 'function'
    ? (value as (row: T) => TValue)(row)
    : value;
}

/** Pick the accessible label for a column, falling back to its key. */
export function getColumnLabel<T>(column: DataListColumn<T>): string {
  if (column.ariaLabel) return column.ariaLabel;
  if (typeof column.label === 'string') return column.label;
  return column.key;
}

/** Resolve the raw value displayed by a built-in cell renderer. */
export function getRawValue<T>(column: DataListColumn<T>, row: T): unknown {
  if (column.value) return column.value(row);
  if (column.accessor !== undefined) return row[column.accessor];
  return undefined;
}

/** Convert a raw value to a readable fallback label. */
export function toDisplay(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  return String(value);
}

/**
 * Build a formatter for one column and row.
 * The returned formatter only exposes the raw cell value to the column
 * formatter so built-in cell components stay independent from the row shape.
 */
export function createFormatter<T>(
  column: DataListColumn<T>,
  row: T,
): ((value: unknown) => ReactNode) | undefined {
  return column.format
    ? (value: unknown): ReactNode => column.format?.(value, row) ?? null
    : undefined;
}

/** Resolve a static or row-derived footer value for one column. */
export function resolveFooter<T>(
  column: DataListColumn<T>,
  rows: T[],
): ReactNode {
  return typeof column.footer === 'function'
    ? column.footer(rows)
    : column.footer;
}
