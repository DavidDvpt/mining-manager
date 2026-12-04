import { NativeSelect } from '../../native-select';
import { getColumnLabel } from '../data-list.utils';
import type { DataListColumn } from '../data-list.types';
import styles from './cells.module.scss';

type SelectCellProps<T> = {
  column: DataListColumn<T>;
  row: T;
  value: unknown;
};

/**
 * Render a select control as a table cell.
 * The click is stopped so the surrounding row is not activated.
 */
export function SelectCell<T>({
  column,
  row,
  value,
}: SelectCellProps<T>): import('react').JSX.Element {
  const selectValue = column.selectValue
    ? column.selectValue(row)
    : String(value ?? '');

  return (
    <NativeSelect
      className={styles.compactSelect}
      value={selectValue}
      disabled={column.selectDisabled?.(row)}
      aria-label={getColumnLabel(column)}
      onClick={(event): void => event.stopPropagation()}
      onChange={(event): void =>
        column.onSelectChange?.(row, event.target.value)
      }
    >
      {(column.selectOptions ?? []).map(
        (option): import('react').JSX.Element => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ),
      )}
    </NativeSelect>
  );
}

export default SelectCell;
