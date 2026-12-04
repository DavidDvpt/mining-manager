import { clsx } from 'clsx';
import { getColumnFlex, resolveFooter } from './data-list.utils';
import type { DataListFooterProps } from './data-list.types';
import styles from './data-list.module.scss';

/** Render the flex footer row aligned with the column definitions. */
export function DataListFooter<T>({
  columns,
  rows,
  className,
  rowClassName,
}: DataListFooterProps<T>): import('react').JSX.Element {
  return (
    <div role="rowgroup" className={clsx(styles.footer, className)}>
      <div role="row" className={clsx(styles.footerRow, rowClassName)}>
        {columns.map((column): import('react').JSX.Element => (
          <div
            key={column.key}
            role="cell"
            data-align={column.align ?? 'left'}
            className={clsx(
              styles.cell,
              styles.footerCell,
              column.footerCellClassName,
            )}
            style={{ flex: getColumnFlex(column) }}
          >
            {resolveFooter(column, rows)}
          </div>
        ))}
      </div>
    </div>
  );
}

export default DataListFooter;
