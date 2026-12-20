import { clsx } from 'clsx';
import { TooltipProvider } from '../tooltip';
import { DataListRowView } from './DataListRowView';
import type { DataListProps } from './data-list.types';
import styles from './data-list.module.scss';

export function DataList({
  rows,
  isLoading = false,
  isError = false,
  loadingMessage,
  errorMessage,
  emptyMessage,
  locale,
  ariaLabel,
  listClassName,
  stateClassName,
}: DataListProps): import('react').JSX.Element {
  const hasBodyRows = rows.some((row) => !row.type || row.type === 'body');
  const state = isLoading
    ? 'loading'
    : isError
      ? 'error'
      : !hasBodyRows
        ? 'empty'
        : null;
  const visibleRows = state
    ? rows.filter((row) => row.type === 'header' || row.type === 'footer')
    : rows;
  const footerIndex = visibleRows.findIndex((row) => row.type === 'footer');
  const stateIndex = footerIndex === -1 ? visibleRows.length : footerIndex;
  const stateMessage = isLoading
    ? loadingMessage
    : isError
      ? errorMessage
      : emptyMessage;

  const stateRow = state && (
    <div
      role="rowgroup"
      data-state={state}
      className={clsx(styles.state, stateClassName)}
    >
      <div role="row">
        <div role="cell">{stateMessage}</div>
      </div>
    </div>
  );

  return (
    <TooltipProvider>
      <div
        role="table"
        aria-label={ariaLabel}
        className={clsx(styles.list, listClassName)}
      >
        {visibleRows.slice(0, stateIndex).map((row) => (
          <DataListRowView key={row.key} row={row} locale={locale} />
        ))}
        {stateRow}
        {visibleRows.slice(stateIndex).map((row) => (
          <DataListRowView key={row.key} row={row} locale={locale} />
        ))}
      </div>
    </TooltipProvider>
  );
}

export default DataList;
