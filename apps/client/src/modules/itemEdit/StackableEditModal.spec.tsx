import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { StackableEditModal } from './StackableEditModal';

const api = vi.hoisted(() => ({ request: vi.fn(), stock: vi.fn() }));

vi.mock('@/api/mutator/customInstance', () => ({
  customInstance: api.request,
}));
vi.mock('@/api/generated/miningManagerAPI', () => ({
  getApiV1LotsItemItemIdStock: api.stock,
  getGetApiV1LotsItemItemIdStockQueryKey: (id: string) => ['stock', id],
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('displays reserved stock and sends a valid target quantity', async () => {
  api.request.mockImplementation(({ method }: { method: string }) =>
    Promise.resolve(
      method === 'GET'
        ? [{ id: 'item-1', name: 'Oil', imgId: 123 }]
        : undefined,
    ),
  );
  api.stock.mockResolvedValue({ totalQuantity: 10, reservedQuantity: 3 });
  const close = vi.fn();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <StackableEditModal onClose={close} />
    </QueryClientProvider>,
  );

  const option = await screen.findByRole('option', { name: 'Oil' });
  expect(option.querySelector('img')?.getAttribute('src')).toContain(
    '/123?size=normal',
  );
  fireEvent.click(option);
  expect(api.request).toHaveBeenCalledWith({
    url: '/api/v1/transaction/adjustment/items',
    method: 'GET',
  });
  expect(
    (await screen.findByText('Current stock:')).parentElement?.textContent,
  ).toContain('10');
  expect(screen.getByText('Reserved:').parentElement?.textContent).toContain(
    '3',
  );
  const quantity = screen.getByLabelText('New stock');
  fireEvent.change(quantity, { target: { value: '2' } });
  expect(
    (screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  fireEvent.change(quantity, { target: { value: '6' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() =>
    expect(api.request).toHaveBeenCalledWith({
      url: '/api/v1/transaction/adjustment',
      method: 'POST',
      data: { item_id: 'item-1', quantity: 6, expected_quantity: 10 },
    }),
  );
  await waitFor(() => expect(close).toHaveBeenCalled());
});
