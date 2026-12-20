import { IconCell } from '../../icon-cell';
import type { DataListCellRendererProps } from '../data-list.types';
import { DateCell } from './DateCell';
import { NumberCell } from './NumberCell';
import { SelectCell } from './SelectCell';
import { TextCell } from './TextCell';

export function CellRenderer({
  column,
  locale,
}: DataListCellRendererProps): import('react').ReactNode {
  if (column.content !== undefined) return column.content;

  const { value, format } = column;

  switch (column.kind) {
    case 'icon':
      return column.icon ? (
        <IconCell
          icon={column.icon}
          label={column.iconAriaLabel ?? column.ariaLabel ?? column.key}
          tooltip={column.iconTooltip}
          variant={column.iconVariant}
          disabled={column.disabled}
          visible={column.isIconVisible ?? true}
          className={column.iconClassName}
          onClick={column.onCellClick}
        />
      ) : null;
    case 'select':
      return <SelectCell column={column} />;
    case 'number':
      return <NumberCell value={value} locale={locale} format={format} />;
    case 'date':
      return <DateCell value={value} locale={locale} format={format} />;
    default:
      return <TextCell value={value} format={format} />;
  }
}

export default CellRenderer;
