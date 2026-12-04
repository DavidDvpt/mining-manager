import { IconCell } from '../../icon-cell';
import {
  createFormatter,
  getColumnLabel,
  getRawValue,
  resolveValue,
} from '../data-list.utils';
import type { DataListCellRendererProps } from '../data-list.types';
import { DateCell } from './DateCell';
import { NumberCell } from './NumberCell';
import { SelectCell } from './SelectCell';
import { TextCell } from './TextCell';

/** Render one cell through the column kind configured by the application. */
export function CellRenderer<T>({
  column,
  row,
  locale,
}: DataListCellRendererProps<T>): import('react').ReactNode {
  if (column.render) return <>{column.render(row)}</>;

  const rawValue = getRawValue(column, row);
  const format = createFormatter(column, row);

  switch (column.kind) {
    case 'icon': {
      const visible = column.isIconVisible?.(row) ?? true;
      const icon = resolveValue<T, import('react').ReactNode>(column.icon, row);

      if (!icon) return null;

      return (
        <IconCell
          icon={icon}
          label={
            resolveValue<T, string>(column.iconAriaLabel, row) ??
            getColumnLabel(column)
          }
          tooltip={resolveValue<T, import('react').ReactNode>(
            column.iconTooltip,
            row,
          )}
          variant={column.iconVariant}
          disabled={column.disabled?.(row)}
          visible={visible}
          className={column.iconClassName}
          onClick={(): void => column.onCellClick?.(row)}
        />
      );
    }

    case 'select':
      return <SelectCell column={column} row={row} value={rawValue} />;

    case 'number':
      return <NumberCell value={rawValue} locale={locale} format={format} />;

    case 'date':
      return <DateCell value={rawValue} locale={locale} format={format} />;

    case 'text':
    case 'custom':
    default:
      return <TextCell value={rawValue} format={format} />;
  }
}

export default CellRenderer;
