import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataList } from './DataList';
import type { DataListProps, DataListRow } from './data-list.types';

const header: DataListRow = {
  key: 'header',
  type: 'header',
  cells: [
    { key: 'name', content: 'Name', flex: '1 1 14rem' },
    { key: 'amount', content: 'Amount', align: 'right' },
  ],
};
const body: DataListRow = {
  key: 'one',
  cells: [
    { key: 'name', value: 'Alpha', flex: '1 1 14rem' },
    { key: 'amount', kind: 'number', value: 10, align: 'right' },
  ],
};
const footer: DataListRow = {
  key: 'footer',
  type: 'footer',
  cells: [
    { key: 'name', content: 'Total', flex: '1 1 14rem' },
    { key: 'amount', content: 10, align: 'right' },
  ],
};

const defaultProps: DataListProps = {
  rows: [header, body, footer],
  loadingMessage: 'Loading…',
  errorMessage: 'Something went wrong.',
  emptyMessage: 'No data.',
};

function renderList(props: Partial<DataListProps> = {}) {
  return render(<DataList {...defaultProps} {...props} />);
}

describe('DataList', () => {
  it('renders explicit header, body and footer rows in order with table roles', () => {
    renderList();
    expect(screen.getByRole('table')).toBeTruthy();
    const rows = screen.getAllByRole('row');
    expect(
      within(rows[0]).getByRole('columnheader', { name: 'Name' }),
    ).toBeTruthy();
    expect(within(rows[1]).getByRole('cell', { name: 'Alpha' })).toBeTruthy();
    expect(within(rows[2]).getByRole('cell', { name: 'Total' })).toBeTruthy();
    expect(rows.map((row) => row.parentElement?.dataset.rowType)).toEqual([
      'header',
      'body',
      'footer',
    ]);
  });

  it('does not create header or footer rows automatically and preserves body order', () => {
    renderList({
      rows: [
        body,
        { key: 'two', type: 'body', cells: [{ key: 'name', value: 'Beta' }] },
      ],
    });
    expect(screen.queryByRole('columnheader')).toBeNull();
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Alpha');
    expect(rows[1].textContent).toContain('Beta');
  });

  it('combines list, row and independent cell classes with the built-in styles', () => {
    renderList({
      listClassName: 'root-class',
      rows: [
        { ...header, rowClassName: 'header-class' },
        {
          ...body,
          rowClassName: 'body-class',
          cells: [
            { ...body.cells[0], cellClassName: 'name-class' },
            { ...body.cells[1], cellClassName: 'amount-class' },
          ],
        },
        { ...footer, rowClassName: 'footer-class' },
      ],
    });
    expect(screen.getByRole('table').className).toContain('root-class');
    const [headerRow, bodyRow, footerRow] = screen.getAllByRole('row');
    for (const [row, type] of [
      [headerRow, 'header'],
      [bodyRow, 'body'],
      [footerRow, 'footer'],
    ] as const) {
      expect(row.className).toContain(type + '-class');
      expect(row.className).toContain('row');
      expect(row.className).toContain(type);
    }
    const cells = within(bodyRow).getAllByRole('cell');
    expect(cells[0].className).toContain('name-class');
    expect(cells[0].className).not.toContain('amount-class');
    expect(cells[1].className).toContain('amount-class');
  });

  it('uses explicit flex widths and leaves omitted widths to CSS across all rows', () => {
    renderList();
    for (const row of screen.getAllByRole('row')) {
      const [first, second] = Array.from(row.children) as HTMLElement[];
      expect(first.style.flex).toBe('1 1 14rem');
      expect(second.style.flex).toBe('');
      expect(second.getAttribute('style')).toBeNull();
      expect(second.className).toContain('cell');
      expect(second.dataset.align).toBe('right');
    }
  });

  it('renders loading, error and empty states while retaining explicit header and footer', () => {
    const { rerender } = renderList({ isLoading: true });
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByText('Alpha')).toBeNull();
    expect(screen.getByText('Total')).toBeTruthy();

    rerender(<DataList {...defaultProps} rows={[header]} isError />);
    expect(screen.getByText('Something went wrong.')).toBeTruthy();
    expect(screen.queryByText('Total')).toBeNull();

    rerender(<DataList {...defaultProps} rows={[header, footer]} />);
    expect(screen.getByText('No data.')).toBeTruthy();
    expect(screen.getAllByRole('rowgroup').at(-1)?.textContent).toContain(
      'Total',
    );
  });

  it('dispatches click and keyboard actions without activating the row', () => {
    const onRowClick = vi.fn();
    const onCellClick = vi.fn();
    renderList({
      rows: [
        {
          ...body,
          onRowClick,
          cells: [{ ...body.cells[0], onCellClick }, body.cells[1]],
        },
      ],
    });
    const cell = screen.getByText('Alpha');
    fireEvent.click(cell);
    fireEvent.keyDown(cell, { key: 'Enter' });
    fireEvent.keyDown(cell, { key: ' ' });
    expect(onCellClick).toHaveBeenCalledTimes(3);
    expect(onRowClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('10'));
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it('renders select controls and forwards changes without activating the row', () => {
    const onRowClick = vi.fn();
    const onSelectChange = vi.fn();
    const select = {
      key: 'status',
      ariaLabel: 'Status',
      kind: 'select' as const,
      selectOptions: [
        { label: 'Open', value: 'OPEN' },
        { label: 'Closed', value: 'CLOSED' },
      ],
      selectValue: 'OPEN',
      onSelectChange,
    };
    renderList({
      rows: [
        { key: 'one', onRowClick, cells: [select] },
        { key: 'two', cells: [{ ...select, selectDisabled: true }] },
      ],
    });
    const selects = screen.getAllByRole('combobox', {
      name: 'Status',
    }) as HTMLSelectElement[];
    expect(selects[0].value).toBe('OPEN');
    expect(selects[1].disabled).toBe(true);
    fireEvent.click(selects[0]);
    fireEvent.change(selects[0], { target: { value: 'CLOSED' } });
    expect(onSelectChange).toHaveBeenCalledWith('CLOSED');
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('renders text, formatted numbers, dates, icons and custom cells', () => {
    const onCellClick = vi.fn();
    const onRowClick = vi.fn();
    renderList({
      locale: 'en-US',
      rows: [
        {
          key: 'renderers',
          onRowClick,
          cells: [
            { key: 'text', value: 'Text' },
            { key: 'number', kind: 'number', value: 1234 },
            { key: 'date', kind: 'date', value: '2026-01-02T12:00:00' },
            {
              key: 'formatted',
              kind: 'number',
              value: 12,
              format: (value) => String(value) + ' PED',
            },
            {
              key: 'icon',
              kind: 'icon',
              icon: <span>+</span>,
              iconAriaLabel: 'Add',
              onCellClick,
            },
            { key: 'custom', kind: 'custom', content: <strong>Custom</strong> },
          ],
        },
      ],
    });
    for (const content of ['Text', '1,234', '1/2/2026', '12 PED', 'Custom']) {
      expect(screen.getByText(content)).toBeTruthy();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onCellClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
