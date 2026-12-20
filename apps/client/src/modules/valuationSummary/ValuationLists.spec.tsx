import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProfitSection } from './ProfitSection';
import { StockValuationSection } from './stockValuationSection/StockValuationSection';

const profits = {
  trade: '1.23',
  mining: '-0.25',
  running: '0.1',
  returned: '0.2',
  refinage: '0.3',
  total: '1.58',
};

const stock = [
  { id: 'one', name: 'Ore', quantity: 3, tt: '0.1' },
  { id: 'two', name: 'Enmatter', quantity: 4, tt: '0.2' },
  { id: 'zero', name: 'Empty', quantity: 10, tt: '0' },
];

describe('Valuation lists', () => {
  it('displays the stock totals in aligned columns and hides them during loading and errors', () => {
    const { rerender } = render(
      <StockValuationSection stock={stock} isLoading={false} isError={false} />,
    );
    const table = screen.getByRole('table');
    expect(within(table).queryByText('Empty')).toBeNull();
    const rows = within(table).getAllByRole('row');
    const footer = rows[rows.length - 1];
    const cells = within(footer).getAllByRole('cell');
    expect(cells[1].textContent).toBe('7');
    expect(cells[2].textContent).toBe('0,30');
    expect(cells[2].dataset.align).toBe('right');
    expect(cells[2].style.flex).toBe('');
    expect(within(rows[0]).getAllByRole('columnheader')[2].style.flex).toBe('');

    rerender(<StockValuationSection stock={stock} isLoading isError={false} />);
    expect(table.querySelector('[data-row-type="footer"]')).toBeNull();
    expect(table.querySelector('[data-state="loading"]')).toBeTruthy();

    rerender(<StockValuationSection stock={stock} isLoading={false} isError />);
    expect(table.querySelector('[data-row-type="footer"]')).toBeNull();
    expect(table.querySelector('[data-state="error"]')).toBeTruthy();

    rerender(
      <StockValuationSection stock={[]} isLoading={false} isError={false} />,
    );
    expect(table.querySelector('[data-state="empty"]')).toBeTruthy();
    expect(within(table).getByText('0,00')).toBeTruthy();
  });

  it('displays the profit total only when data is ready', () => {
    const { rerender } = render(
      <ProfitSection profits={profits} isLoading={false} isError={false} />,
    );
    const table = screen.getByRole('table');
    expect(within(table).getByText('-0,25')).toBeTruthy();
    expect(within(table).getByText('1,58').closest('strong')).toBeTruthy();

    rerender(<ProfitSection profits={profits} isLoading isError={false} />);
    expect(table.querySelector('[data-row-type="footer"]')).toBeNull();

    rerender(<ProfitSection profits={profits} isLoading={false} isError />);
    expect(table.querySelector('[data-row-type="footer"]')).toBeNull();

    rerender(
      <ProfitSection profits={undefined} isLoading={false} isError={false} />,
    );
    expect(table.querySelector('[data-state="empty"]')).toBeTruthy();
    expect(table.querySelector('[data-row-type="footer"]')).toBeNull();
  });
});
