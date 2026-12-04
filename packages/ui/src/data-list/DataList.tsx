import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import { TooltipProvider } from '../tooltip';
import { DataListBody } from './DataListBody';
import { DataListFooter } from './DataListFooter';
import { DataListHeader } from './DataListHeader';
import type { DataListProps } from './data-list.types';
import styles from './data-list.module.scss';

/**
 * Render a generic, flex-based list with an optional header and footer.
 *
 * The same column definitions drive header, body and footer cells, including
 * their per-cell classes and flex sizing. Tooltips used by icon cells share a
 * single provider for consistent delays.
 *
 * @returns The complete table-like list.
 */
export function DataList<T>({
  columns,
  rows,
  getRowKey,
  showHeader = true,
  showFooter,
  footer,
  onRowClick,
  isLoading = false,
  isError = false,
  loadingMessage,
  errorMessage,
  emptyMessage,
  rowHeight = 44,
  locale,
  grow = false,
  bordered = true,
  ariaLabel,
  className,
  headerClassName,
  bodyClassName,
  footerClassName,
  footerRowClassName,
  rowBaseClassName,
  rowClassName,
  stateClassName,
}: DataListProps<T>): import('react').JSX.Element {
  const hasRows = rows.length > 0;
  const hasColumnFooter = columns.some(
    (column): boolean => column.footer !== undefined,
  );
  const hasFooterContent = hasColumnFooter || footer !== undefined;
  const shouldShowFooter =
    showFooter === true
      ? hasFooterContent
      : (showFooter ?? (hasFooterContent && !isLoading && !isError && hasRows));

  const rootStyle = {
    '--data-list-row-height': `${rowHeight}px`,
  } as CSSProperties;

  return (
    <TooltipProvider>
      <div
        role="table"
        aria-label={ariaLabel}
        className={clsx(
          styles.list,
          bordered && styles.bordered,
          grow && styles.grow,
          className,
        )}
        style={rootStyle}
      >
        {showHeader ? (
          <DataListHeader columns={columns} className={headerClassName} />
        ) : null}

        {isLoading ? (
          <div role="rowgroup" className={clsx(styles.body, bodyClassName)}>
            <div className={clsx(styles.state, stateClassName)}>
              {loadingMessage}
            </div>
          </div>
        ) : isError ? (
          <div role="rowgroup" className={clsx(styles.body, bodyClassName)}>
            <div
              className={clsx(styles.state, styles.errorState, stateClassName)}
            >
              {errorMessage}
            </div>
          </div>
        ) : !hasRows ? (
          <div role="rowgroup" className={clsx(styles.body, bodyClassName)}>
            <div className={clsx(styles.state, stateClassName)}>
              {emptyMessage}
            </div>
          </div>
        ) : (
          <DataListBody
            columns={columns}
            rows={rows}
            getRowKey={getRowKey}
            locale={locale}
            onRowClick={onRowClick}
            rowBaseClassName={rowBaseClassName}
            rowClassName={rowClassName}
            className={bodyClassName}
          />
        )}

        {shouldShowFooter ? (
          footer ? (
            <div className={clsx(styles.footer, footerClassName)}>{footer}</div>
          ) : (
            <DataListFooter
              columns={columns}
              rows={rows}
              className={footerClassName}
              rowClassName={footerRowClassName}
            />
          )
        ) : null}
      </div>
    </TooltipProvider>
  );
}

export default DataList;
