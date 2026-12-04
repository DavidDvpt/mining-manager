import { clsx } from 'clsx';
import { CellRenderer } from './cells/CellRenderer';
import { getColumnFlex } from './data-list.utils';
import type { DataListBodyProps } from './data-list.types';
import styles from './data-list.module.scss';

/** Render the list rows and dispatch every cell to its column renderer. */
export function DataListBody<T>({
  columns,
  rows,
  getRowKey,
  locale,
  onRowClick,
  rowBaseClassName,
  rowClassName,
  className,
}: DataListBodyProps<T>): import('react').JSX.Element {
  return (
    <div role="rowgroup" className={clsx(styles.body, className)}>
      {rows.map((row): import('react').JSX.Element => {
        const customRowClassName =
          typeof rowClassName === 'function' ? rowClassName(row) : rowClassName;

        return (
          <div
            key={getRowKey(row)}
            role="row"
            className={clsx(
              styles.row,
              rowBaseClassName,
              customRowClassName,
              onRowClick && styles.clickable,
            )}
            onClick={onRowClick ? (): void => onRowClick(row) : undefined}
          >
            {columns.map((column): import('react').JSX.Element => {
              const hasCellClick = Boolean(column.onCellClick);
              const isControlCell =
                column.kind === 'select' || column.kind === 'icon';

              return (
                <div
                  key={column.key}
                  role="cell"
                  data-align={column.align ?? 'left'}
                  className={clsx(
                    styles.cell,
                    column.bodyCellClassName,
                    !isControlCell && hasCellClick && styles.clickable,
                  )}
                  style={{ flex: getColumnFlex(column) }}
                  tabIndex={!isControlCell && hasCellClick ? 0 : undefined}
                  onClick={
                    isControlCell
                      ? (event): void => event.stopPropagation()
                      : hasCellClick
                        ? (event): void => {
                            event.stopPropagation();
                            column.onCellClick?.(row);
                          }
                        : undefined
                  }
                  onKeyDown={
                    !isControlCell && hasCellClick
                      ? (event): void => {
                          if (event.key !== 'Enter' && event.key !== ' ') {
                            return;
                          }

                          event.preventDefault();
                          event.stopPropagation();
                          column.onCellClick?.(row);
                        }
                      : undefined
                  }
                >
                  <CellRenderer column={column} row={row} locale={locale} />
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default DataListBody;
