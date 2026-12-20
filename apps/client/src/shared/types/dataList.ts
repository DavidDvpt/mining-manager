import type { DataListColumn } from '@em-app/ui';
import type { ReactNode } from 'react';

export type ValueOrFactory<T, V> = V | ((row: T) => V);

/** Shared column layout and the functions used to build concrete list cells. */
export type DataListColumnDefinition<T> = Pick<
  DataListColumn,
  | 'key'
  | 'kind'
  | 'flex'
  | 'align'
  | 'cellClassName'
  | 'ariaLabel'
  | 'selectOptions'
  | 'iconVariant'
  | 'iconClassName'
> & {
  label: ReactNode;
  accessor?: keyof T;
  render?: (row: T) => ReactNode;
  onCellClick?: (row: T) => void;
  disabled?: (row: T) => boolean;
  selectValue?: (row: T) => string;
  selectDisabled?: (row: T) => boolean;
  onSelectChange?: (row: T, value: string) => void;
  icon?: ValueOrFactory<T, ReactNode>;
  iconTooltip?: ValueOrFactory<T, ReactNode>;
  iconAriaLabel?: ValueOrFactory<T, string>;
  isIconVisible?: (row: T) => boolean;
};
