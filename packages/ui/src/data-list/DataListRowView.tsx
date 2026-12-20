import { clsx } from 'clsx';
import { CellRenderer } from './cells/CellRenderer';
import type { DataListRow } from './data-list.types';
import styles from './data-list.module.scss';

type DataListRowViewProps = {
  row: DataListRow;
  locale?: string;
};

export function DataListRowView({
  row,
  locale,
}: DataListRowViewProps): import('react').JSX.Element {
  const type = row.type ?? 'body';

  return (
    <div role="rowgroup" data-row-type={type} className={styles.group}>
      <div
        role="row"
        className={clsx(
          styles.row,
          styles[type],
          row.rowClassName,
          row.onRowClick && styles.clickable,
        )}
        onClick={row.onRowClick}
      >
        {row.cells.map((column) => {
          const isControlCell =
            column.kind === 'select' || column.kind === 'icon';
          const hasCellClick =
            !isControlCell && !!column.onCellClick && !column.disabled;

          return (
            <div
              key={column.key}
              role={type === 'header' ? 'columnheader' : 'cell'}
              data-align={column.align ?? 'left'}
              className={clsx(
                styles.cell,
                column.cellClassName,
                hasCellClick && styles.clickable,
              )}
              style={
                column.flex === undefined ? undefined : { flex: column.flex }
              }
              tabIndex={hasCellClick ? 0 : undefined}
              onClick={
                isControlCell || column.onCellClick
                  ? (event) => {
                      event.stopPropagation();
                      if (hasCellClick) column.onCellClick?.();
                    }
                  : undefined
              }
              onKeyDown={
                hasCellClick
                  ? (event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return;
                      event.preventDefault();
                      event.stopPropagation();
                      column.onCellClick?.();
                    }
                  : undefined
              }
            >
              <CellRenderer column={column} locale={locale} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
