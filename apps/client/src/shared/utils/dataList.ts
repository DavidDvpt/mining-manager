import type { DataListColumn, DataListRow } from '@em-app/ui';
import type { ReactNode } from 'react';
import type { DataListColumnDefinition, ValueOrFactory } from '@/shared/types';

function resolveValue<T, V>(
  value: ValueOrFactory<T, V> | undefined,
  row: T,
): V | undefined {
  return typeof value === 'function' ? (value as (row: T) => V)(row) : value;
}

function columnLayout<T>({
  key,
  flex,
  align,
}: DataListColumnDefinition<T>): DataListColumn {
  return { key, flex, align };
}

export function createDataListHeader<T>(
  columns: DataListColumnDefinition<T>[],
): DataListRow {
  return {
    key: 'header',
    type: 'header',
    cells: columns.map((column) => ({
      ...columnLayout(column),
      content: column.label ?? null,
    })),
  };
}

export function createDataListRow<T>(
  row: T,
  columns: DataListColumnDefinition<T>[],
  key: string,
  rowClassName?: string,
): DataListRow {
  return {
    key,
    rowClassName,
    cells: columns.map((column) => ({
      ...columnLayout(column),
      kind: column.kind,
      cellClassName: column.cellClassName,
      ariaLabel:
        column.ariaLabel ??
        (typeof column.label === 'string' ? column.label : column.key),
      content: column.render ? (column.render(row) ?? null) : undefined,
      value: column.accessor === undefined ? undefined : row[column.accessor],
      onCellClick: column.onCellClick
        ? () => column.onCellClick?.(row)
        : undefined,
      disabled: column.disabled?.(row),
      selectOptions: column.selectOptions,
      selectValue: column.selectValue?.(row),
      selectDisabled: column.selectDisabled?.(row),
      onSelectChange: column.onSelectChange
        ? (value) => column.onSelectChange?.(row, value)
        : undefined,
      icon: resolveValue(column.icon, row),
      iconTooltip: resolveValue(column.iconTooltip, row),
      iconAriaLabel: resolveValue(column.iconAriaLabel, row),
      iconVariant: column.iconVariant,
      iconClassName: column.iconClassName,
      isIconVisible: column.isIconVisible?.(row),
    })),
  };
}

export function createDataListRows<T>(
  rows: T[],
  columns: DataListColumnDefinition<T>[],
  getRowKey: (row: T) => string,
  getRowClassName?: (row: T) => string,
): DataListRow[] {
  return rows.map((row) =>
    createDataListRow(row, columns, getRowKey(row), getRowClassName?.(row)),
  );
}

export function createDataListFooter<T>(
  columns: DataListColumnDefinition<T>[],
  content: Record<string, ReactNode>,
  rowClassName?: string,
): DataListRow {
  return {
    key: 'footer',
    type: 'footer',
    rowClassName,
    cells: columns.map((column) => ({
      ...columnLayout(column),
      content: content[column.key] ?? null,
    })),
  };
}
