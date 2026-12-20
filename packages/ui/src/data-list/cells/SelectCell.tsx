import { NativeSelect } from '../../native-select';
import type { DataListColumn } from '../data-list.types';
import styles from './cells.module.scss';

type SelectCellProps = {
  column: DataListColumn;
};

export function SelectCell({
  column,
}: SelectCellProps): import('react').JSX.Element {
  return (
    <NativeSelect
      className={styles.compactSelect}
      value={column.selectValue ?? String(column.value ?? '')}
      disabled={column.selectDisabled}
      aria-label={column.ariaLabel ?? column.key}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => column.onSelectChange?.(event.target.value)}
    >
      {(column.selectOptions ?? []).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}

export default SelectCell;
