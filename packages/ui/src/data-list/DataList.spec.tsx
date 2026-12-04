import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataList } from './DataList';
import type { DataListColumn, DataListProps } from './data-list.types';

type Row = {
  id: string;
  name: string;
  amount: number;
  status: string;
};

const rows: Row[] = [
  { id: 'one', name: 'Alpha', amount: 10, status: 'OPEN' },
  { id: 'two', name: 'Beta', amount: 20, status: 'CLOSED' },
];

const baseColumns: DataListColumn<Row>[] = [
  { key: 'name', label: 'Name', flex: '1 1 14rem', accessor: 'name' },
  {
    key: 'amount',
    label: 'Amount',
    kind: 'number',
    flex: '0 1 6rem',
    align: 'right',
    accessor: 'amount',
  },
];

/** Render a list with the mandatory props filled in. */
function renderList(
  props: Partial<DataListProps<Row>> = {},
): ReturnType<typeof render> {
  return render(
    <DataList<Row>
      columns={baseColumns}
      rows={rows}
      getRowKey={(row): string => row.id}
      loadingMessage="Loading…"
      errorMessage="Something went wrong."
      emptyMessage="No data."
      {...props}
    />,
  );
}

describe('DataList', () => {
  it('renders header, body and column footer with table roles', () => {
    renderList({
      columns: [
        ...baseColumns.map((column) => ({
          ...column,
          footer: (): string => 'Total',
          footerCellClassName: 'total-cell',
        })),
      ],
    });

    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'Alpha' })).toBeTruthy();

    const footer = screen.getAllByText('Total')[0].closest('[role="rowgroup"]');
    expect(footer).toBeTruthy();
    expect(screen.getAllByText('Total')[0].className).toContain('total-cell');
  });

  it('applies part, cell and row class names', () => {
    renderList({
      className: 'root-class',
      headerClassName: 'header-class',
      bodyClassName: 'body-class',
      footerClassName: 'footer-class',
      footerRowClassName: 'footer-row-class',
      rowBaseClassName: 'row-base-class',
      rowClassName: 'row-class',
      columns: [
        {
          ...baseColumns[0],
          headerCellClassName: 'header-cell-class',
          bodyCellClassName: 'body-cell-class',
          footerCellClassName: 'footer-cell-class',
          footer: () => 'Foot',
        },
      ],
      rows: [rows[0]],
    });

    expect(screen.getByRole('table').className).toContain('root-class');
    expect(
      screen.getByRole('columnheader', { name: 'Name' }).className,
    ).toContain('header-cell-class');
    expect(
      screen.getByRole('columnheader', { name: 'Name' }).closest('[role="row"]')
        ?.className,
    ).toContain('header-class');
    expect(
      screen
        .getAllByRole('rowgroup')
        .some((group): boolean => group.className.includes('body-class')),
    ).toBe(true);
    expect(screen.getByRole('cell', { name: 'Alpha' }).className).toContain(
      'body-cell-class',
    );

    const row = screen
      .getByRole('cell', { name: 'Alpha' })
      .closest('[role="row"]');
    expect(row?.className).toContain('row-base-class');
    expect(row?.className).toContain('row-class');

    const footer = screen.getByText('Foot').closest('[role="rowgroup"]');
    expect(footer?.className).toContain('footer-class');
    expect(
      screen.getByText('Foot').closest('[role="row"]')?.className,
    ).toContain('footer-row-class');
    expect(screen.getByText('Foot').className).toContain('footer-cell-class');
  });

  it('supports a row class name function', () => {
    renderList({
      rowClassName: (row): string => `state-${row.status}`,
    });

    const cell = screen.getByRole('cell', { name: 'Alpha' });
    expect(cell.closest('[role="row"]')?.className).toContain('state-OPEN');
  });

  it('renders loading, error and empty states', () => {
    const { rerender } = renderList({ rows: [], isLoading: true });
    expect(screen.getByText('Loading…')).toBeTruthy();

    rerender(
      <DataList<Row>
        columns={baseColumns}
        rows={[]}
        getRowKey={(row): string => row.id}
        loadingMessage="Loading…"
        errorMessage="Something went wrong."
        emptyMessage="No data."
        isError
      />,
    );
    expect(screen.getByText('Something went wrong.')).toBeTruthy();

    rerender(
      <DataList<Row>
        columns={baseColumns}
        rows={[]}
        getRowKey={(row): string => row.id}
        loadingMessage="Loading…"
        errorMessage="Something went wrong."
        emptyMessage="No data."
      />,
    );
    expect(screen.getByText('No data.')).toBeTruthy();
  });

  it('calls row and cell click handlers', () => {
    const onRowClick = vi.fn();
    const onCellClick = vi.fn();

    renderList({
      onRowClick,
      columns: [
        {
          ...baseColumns[0],
          onCellClick,
        },
      ],
      rows: [rows[0]],
    });

    fireEvent.click(screen.getByText('Alpha'));
    expect(onCellClick).toHaveBeenCalledWith(rows[0]);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('calls the row click handler from a regular cell', () => {
    const onRowClick = vi.fn();

    renderList({ onRowClick, rows: [rows[0]] });

    fireEvent.click(screen.getByText('Alpha'));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });

  it('renders a select cell and forwards changes', () => {
    const onSelectChange = vi.fn();

    renderList({
      columns: [
        {
          key: 'status',
          label: 'Status',
          kind: 'select',
          flex: '0 0 11rem',
          accessor: 'status',
          selectOptions: [
            { label: 'Open', value: 'OPEN' },
            { label: 'Closed', value: 'CLOSED' },
          ],
          selectValue: (row): string => row.status,
          selectDisabled: (row): boolean => row.id === 'two',
          onSelectChange,
        },
      ],
      rows,
    });

    const selects = screen.getAllByRole('combobox', { name: 'Status' });
    expect((selects[0] as HTMLSelectElement).value).toBe('OPEN');
    expect((selects[1] as HTMLSelectElement).disabled).toBe(true);

    fireEvent.change(selects[0], { target: { value: 'CLOSED' } });
    expect(onSelectChange).toHaveBeenCalledWith(rows[0], 'CLOSED');
  });

  it('renders a custom footer and hides the column footer', () => {
    renderList({
      columns: baseColumns.map((column) => ({
        ...column,
        footer: (): string => 'Column footer',
      })),
      footer: <div>Custom footer</div>,
    });

    expect(screen.getByText('Custom footer')).toBeTruthy();
    expect(screen.queryByText('Column footer')).toBeNull();
  });

  it('hides the footer when showFooter is false', () => {
    renderList({
      columns: baseColumns.map((column) => ({
        ...column,
        footer: (): string => 'Column footer',
      })),
      showFooter: false,
    });

    expect(screen.queryByText('Column footer')).toBeNull();
  });
});
