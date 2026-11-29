import type { ChangeEvent, JSX } from 'react';
import type { ItemColumn } from '@/shared/types/listItem';
import { TooltipProvider } from '@/shared/components/tooltip';
import styles from './app-list.module.scss';

export type AppListProps<TRow extends { id: string }> = {
  columns: ItemColumn<TRow>[];
  rows: TRow[];
  isLoading?: boolean;
  isError?: boolean;
  loadingMessage?: string;
  errorMessage?: string;
  emptyMessage?: string;
  getRowClassName?: (row: TRow) => string | undefined;
};

/** Render a generic flex table from row data and declarative column definitions. */
export function AppList<TRow extends { id: string }>({
  columns,
  rows,
  isLoading = false,
  isError = false,
  loadingMessage = 'Loading…',
  errorMessage = 'Unable to load data.',
  emptyMessage = 'No data found.',
  getRowClassName,
}: AppListProps<TRow>): import('react').JSX.Element {
  if (isLoading) return <div className={styles.empty}>{loadingMessage}</div>;
  if (isError) return <div className={styles.empty}>{errorMessage}</div>;
  if (rows.length === 0)
    return <div className={styles.empty}>{emptyMessage}</div>;

  /** Forward a select cell change to the column's row-specific callback. */
  const handleSelectChange = (
    column: ItemColumn<TRow>,
    row: TRow,
    event: ChangeEvent<HTMLSelectElement>,
  ): void | undefined => column.onSelectChange?.(row, event.target.value);

  const bodyColumns = columns.filter((column) => !column.section || column.section === 'body');
  const headerColumns = columns.filter((column) => column.section === 'header');
  const footerColumns = columns.filter((column) => column.section === 'footer');

  return (
    <TooltipProvider>
      <div className={styles.list} role="table">
        <div className={styles.header} role="row">
          {(headerColumns.length ? headerColumns : bodyColumns).map((column): JSX.Element => (
            <div
              key={column.key}
              className={`${styles.cell} ${column.cellClassName ?? ''}`}
              style={{ flex: column.flex, textAlign: column.align ?? 'left' }}
              role="columnheader"
            >
              {column.renderSection?.(rows) ?? column.label}
            </div>
          ))}
        </div>
        <div className={styles.body}>
          {rows.map((row): JSX.Element => (
            <div key={row.id} className={`${styles.row} ${getRowClassName?.(row) ?? ''}`} role="row">
              {bodyColumns.map((column): JSX.Element => (
                <div
                  key={column.key}
                  className={`${styles.cell} ${column.cellClassName ?? ''} ${column.kind === 'button' ? styles.actionCell : ''}`}
                  style={{
                    flex: column.flex,
                    textAlign: column.align ?? 'left',
                  }}
                  role="cell"
                >
                  {column.kind === 'select' ? (
                    <select
                      className={styles.select}
                      value={column.selectValue?.(row) ?? ''}
                      disabled={column.selectDisabled?.(row)}
                      aria-label={column.label}
                      onChange={(event): void | undefined =>
                        handleSelectChange(column, row, event)
                      }
                    >
                      {(column.selectOptions ?? []).map(
                        (option): import('react').JSX.Element => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ),
                      )}
                    </select>
                  ) : (
                    column.render(row)
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
        {footerColumns.length > 0 && (
          <div role="rowgroup" className={styles.footer}>
            <div role="row" className={styles.footerRow}>
              {footerColumns.map((column) => (
                <div key={column.key} role="cell" className={`${styles.cell} ${column.cellClassName ?? ''}`}
                  style={{ flex: column.flex, textAlign: column.align ?? 'left' }}>
                  {column.renderSection?.(rows)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

export default AppList;
