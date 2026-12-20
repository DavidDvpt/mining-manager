import type { ButtonProps } from '../button';
import type { ReactNode } from 'react';

export type DataListAlign = 'left' | 'center' | 'right';
export type DataListColumnKind =
  'text' | 'number' | 'date' | 'select' | 'icon' | 'custom';
export type DataListRowType = 'header' | 'body' | 'footer';

export type DataListSelectOption = {
  label: string;
  value: string;
};

/** One cell with its own content, layout and optional interaction. */
export type DataListColumn = {
  key: string;
  kind?: DataListColumnKind;
  ariaLabel?: string;
  flex?: string;
  align?: DataListAlign;
  cellClassName?: string;
  value?: unknown;
  content?: ReactNode;
  format?: (value: unknown) => ReactNode;

  onCellClick?: () => void;
  disabled?: boolean;
  selectOptions?: DataListSelectOption[];
  selectValue?: string;
  selectDisabled?: boolean;
  onSelectChange?: (value: string) => void;

  icon?: ReactNode;
  iconTooltip?: ReactNode;
  iconAriaLabel?: string;
  iconVariant?: ButtonProps['variant'];
  iconClassName?: string;
  isIconVisible?: boolean;
};

export type DataListRow = {
  key: string;
  type?: DataListRowType;
  cells: DataListColumn[];
  rowClassName?: string;
  onRowClick?: () => void;
};

export type DataListProps = {
  rows: DataListRow[];
  isLoading?: boolean;
  isError?: boolean;
  loadingMessage: ReactNode;
  errorMessage: ReactNode;
  emptyMessage: ReactNode;
  locale?: string;
  ariaLabel?: string;
  listClassName?: string;
  stateClassName?: string;
};

export type DataListCellRendererProps = {
  column: DataListColumn;
  locale?: string;
};
