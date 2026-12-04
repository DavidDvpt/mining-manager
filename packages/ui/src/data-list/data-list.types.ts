import type { ButtonProps } from '../button';
import type { ReactNode } from 'react';

/** Horizontal alignment applied to a list cell. */
export type DataListAlign = 'left' | 'center' | 'right';

/** Built-in cell renderers supported by the generic data list. */
export type DataListColumnKind =
  'text' | 'number' | 'date' | 'select' | 'icon' | 'custom';

/** One option of a select cell. */
export type DataListSelectOption = {
  label: string;
  value: string;
};

/** A static value or a value derived from the current row. */
export type DataListValueOrFactory<T, TValue> = TValue | ((row: T) => TValue);

/**
 * Declarative definition of one generic list column.
 *
 * `flex` is applied verbatim to every header, body and footer cell so the three
 * sections stay aligned without a grid layout.
 */
export type DataListColumn<T = Record<string, unknown>> = {
  key: string;
  label: ReactNode;
  kind?: DataListColumnKind;
  ariaLabel?: string;

  flex?: string;
  align?: DataListAlign;

  accessor?: keyof T;
  value?: (row: T) => unknown;
  render?: (row: T) => ReactNode;
  format?: (value: unknown, row: T) => ReactNode;

  headerCellClassName?: string;
  bodyCellClassName?: string;
  footerCellClassName?: string;

  footer?: ReactNode | ((rows: T[]) => ReactNode);

  onCellClick?: (row: T) => void;
  disabled?: (row: T) => boolean;

  selectOptions?: DataListSelectOption[];
  selectValue?: (row: T) => string;
  selectDisabled?: (row: T) => boolean;
  onSelectChange?: (row: T, value: string) => void;

  icon?: DataListValueOrFactory<T, ReactNode>;
  iconTooltip?: DataListValueOrFactory<T, ReactNode>;
  iconAriaLabel?: DataListValueOrFactory<T, string>;
  iconVariant?: ButtonProps['variant'];
  iconClassName?: string;
  isIconVisible?: (row: T) => boolean;
};

/** Props accepted by the generic {@link DataList}. */
export type DataListProps<T> = {
  columns: DataListColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;

  showHeader?: boolean;
  showFooter?: boolean;
  footer?: ReactNode;
  onRowClick?: (row: T) => void;

  isLoading?: boolean;
  isError?: boolean;
  loadingMessage: ReactNode;
  errorMessage: ReactNode;
  emptyMessage: ReactNode;

  rowHeight?: number;
  locale?: string;
  grow?: boolean;
  bordered?: boolean;

  ariaLabel?: string;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
  footerRowClassName?: string;
  rowBaseClassName?: string;
  rowClassName?: string | ((row: T) => string);
  stateClassName?: string;
};

/** Props shared by the internal header component. */
export type DataListHeaderProps<T> = {
  columns: DataListColumn<T>[];
  className?: string;
};

/** Props shared by the internal body component. */
export type DataListBodyProps<T> = {
  columns: DataListColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  locale?: string;
  onRowClick?: (row: T) => void;
  rowBaseClassName?: string;
  rowClassName?: string | ((row: T) => string);
  className?: string;
};

/** Props shared by the internal footer component. */
export type DataListFooterProps<T> = {
  columns: DataListColumn<T>[];
  rows: T[];
  className?: string;
  rowClassName?: string;
};

/** Props shared by the internal cell renderer. */
export type DataListCellRendererProps<T> = {
  column: DataListColumn<T>;
  row: T;
  locale?: string;
};
