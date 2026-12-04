import { clsx } from 'clsx';
import { getColumnFlex } from './data-list.utils';
import type { DataListHeaderProps } from './data-list.types';
import styles from './data-list.module.scss';

/** Render the flex header row shared by every list column. */
export function DataListHeader<T>({
  columns,
  className,
}: DataListHeaderProps<T>): import('react').JSX.Element | null {
  if (columns.length === 0) return null;

  return (
    <div role="row" className={clsx(styles.header, className)}>
      {columns.map((column): import('react').JSX.Element => (
        <div
          key={column.key}
          role="columnheader"
          data-align={column.align ?? 'left'}
          className={clsx(
            styles.cell,
            styles.headerCell,
            column.headerCellClassName,
          )}
          style={{ flex: getColumnFlex(column) }}
        >
          {column.label}
        </div>
      ))}
    </div>
  );
}

export default DataListHeader;
