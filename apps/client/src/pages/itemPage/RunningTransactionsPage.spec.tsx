import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import RunningTransactionsPage from './RunningTransactionsPage';
import {
  getGetApiV1EnhancersStockQueryKey,
  getGetApiV1LotsItemIdQueryKey,
  getGetApiV1StorageMaterialStockQueryKey,
  getGetApiV1TransactionRunningQueryKey,
} from '@/api/generated/miningManagerAPI';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/api/mutator/customInstance', () => ({ customInstance: request }));

const transaction = {
  sessionId: 'sale-1',
  type: 'SELL',
  status: 'RUNNING',
  kind: 'resource',
  item: { id: 'oil', name: 'Oil', imgId: null },
  quantity: 100,
  lots: [],
  createdAt: '2026-01-02',
  tt: '10',
  fee: '0.1',
  ttc: '10.66',
};

/** Render the page with a fresh query cache and simulated API. */
function renderPage(): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <RunningTransactionsPage />
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  cleanup();
  request.mockReset();
});

describe('RunningTransactionsPage', () => {
  it('shows transaction details and refreshes inventory after a status change', async () => {
    let running = true;
    request.mockImplementation(async ({ method }: { method: string }) => {
      if (method === 'PATCH') {
        running = false;
        return {};
      }
      return running ? [transaction] : [];
    });
    const client = renderPage();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    expect(await screen.findByText('Oil')).toBeTruthy();
    expect(screen.getByText('0,10')).toBeTruthy();
    const select = screen.getByRole('combobox', {
      name: 'Status',
    }) as HTMLSelectElement;
    expect(select.value).toBe('RUNNING');
    fireEvent.change(select, { target: { value: 'SOLDED' } });
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'PATCH',
          url: '/api/v1/transaction/sale-1/status',
          data: { status: 'SOLDED' },
        }),
        undefined,
      ),
    );
    await waitFor(() =>
      expect(screen.getByText('No running transactions.')).toBeTruthy(),
    );
    for (const queryKey of [
      getGetApiV1TransactionRunningQueryKey(),
      getGetApiV1LotsItemIdQueryKey('oil'),
      getGetApiV1StorageMaterialStockQueryKey(),
      getGetApiV1EnhancersStockQueryKey(),
    ]) {
      expect(invalidate).toHaveBeenCalledWith({ queryKey });
    }
  });

  it('sums running sales exactly and displays the TTC total in bold', async () => {
    request.mockResolvedValue([
      { ...transaction, tt: '0.1', ttc: '0.2' },
      { ...transaction, sessionId: 'sale-2', tt: '0.2', ttc: '0.1' },
    ]);
    renderPage();
    await screen.findAllByText('Oil');
    const footer = screen.getAllByRole('rowgroup').at(-1)!;
    const cells = within(footer).getAllByRole('cell');
    expect(cells[4].getAttribute('data-align')).toBe('right');
    expect(cells[6].getAttribute('data-align')).toBe('right');
    expect(cells[4].textContent).toBe('0,30');
    expect(cells[6].textContent).toBe('0,30');
    expect(cells[6].querySelector('strong')).toBeTruthy();
  });

  it('shows zero totals when no sales are running', async () => {
    request.mockResolvedValue([]);
    renderPage();
    await screen.findByText('No running transactions.');
    const cells = within(screen.getAllByRole('rowgroup').at(-1)!).getAllByRole(
      'cell',
    );
    expect(cells[4].textContent).toBe('0,00');
    expect(cells[6].textContent).toBe('0,00');
  });

  it('omits totals while loading or when loading fails', async () => {
    let rejectRequest: (error: Error) => void = () => undefined;
    request.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectRequest = reject;
        }),
    );
    renderPage();
    const table = screen.getByRole('table');
    expect(table.querySelector('[data-state="loading"]')).toBeTruthy();
    expect(table.querySelector('[data-row-type="footer"]')).toBeNull();
    await waitFor(() => expect(request).toHaveBeenCalled());
    rejectRequest(new Error('Failed'));
    await waitFor(() =>
      expect(table.querySelector('[data-state="error"]')).toBeTruthy(),
    );
    expect(table.querySelector('[data-row-type="footer"]')).toBeNull();
  });

  it('keeps the transaction and reports a failed status update', async () => {
    request.mockImplementation(async ({ method }: { method: string }) => {
      if (method === 'PATCH') throw new Error('Failed');
      return [transaction];
    });
    renderPage();
    const select = await screen.findByRole('combobox', { name: 'Status' });
    fireEvent.change(select, { target: { value: 'RETURNED' } });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect((select as HTMLSelectElement).value).toBe('RUNNING');
  });
});
