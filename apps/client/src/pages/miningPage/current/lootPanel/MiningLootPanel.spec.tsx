import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { MiningLootPanel } from './MiningLootPanel';

const save = vi.fn();
vi.mock('@/api/generated/miningManagerAPI', () => ({
  getGetApiV1MiningSessionIdLinesQueryKey: () => ['lines'],
  getGetApiV1ValuationsMiningSessionIdLotsQueryKey: () => ['valuations'],
  useGetApiV1LootMining: () => ({
    data: [
      { id: 'a', name: 'Zinc Ore', type: 'O', value: null },
      { id: 'c', name: 'A Ore', imgId: 42, type: 'PICK_UP', value: null },
    ],
  }),
  useGetApiV1MiningSessionIdLines: () => ({
    data: [
      {
        id: 'l1',
        itemId: 'a',
        item: { name: 'Zinc Ore' },
        qty: 3,
        materialType: 'Ore',
        unitTt: '0.1',
      },
      {
        id: 'l2',
        itemId: 'b',
        item: { name: 'Copper Ingot' },
        qty: 2,
        materialType: 'Refined Ore',
        unitTt: '0.2',
      },
    ],
  }),
  usePostApiV1MiningSessionIdLines: () => ({ mutateAsync: save }),
  usePutApiV1MiningSessionIdLinesSessionLineId: () => ({ mutateAsync: save }),
  useDeleteApiV1MiningSessionIdLinesSessionLineId: () => ({ mutate: vi.fn() }),
}));

it('groups produced resources and adds manual loot through the quantity form', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MiningLootPanel sessionId="s" searchType="E" />
    </QueryClientProvider>,
  );
  expect(screen.getByText('Unrefined')).toBeTruthy();
  expect(screen.getByText('Refined')).toBeTruthy();
  expect(screen.getByLabelText('Quantity: 3').textContent).toBe('3');
  expect(screen.getByLabelText('TT: 0.30').textContent).toBe('0.30');
  expect(screen.getByLabelText('Quantity: 2').textContent).toBe('2');
  expect(screen.getByLabelText('TT: 0.40').textContent).toBe('0.40');
  const search = screen.getByRole('combobox', { name: 'Search mining loot' });
  fireEvent.change(search, { target: { value: 'ore' } });
  const list = screen.getByRole('listbox');
  const option = within(list).getByRole('option', { name: 'A Ore' });
  expect(option.querySelector('img')?.getAttribute('src')).toContain('42');
  expect(option.querySelector('img')?.getAttribute('src')).toContain(
    'size=normal',
  );
  expect(within(list).queryByRole('option', { name: 'Zinc Ore' })).toBeNull();
  fireEvent.keyDown(search, { key: 'Enter' });
  const form = screen.getByRole('dialog');
  fireEvent.change(within(form).getByRole('spinbutton', { name: 'Quantity' }), {
    target: { value: '7' },
  });
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(save).toHaveBeenCalledExactlyOnceWith({
    sessionId: 's',
    data: { item_id: 'c', quantity: 7 },
  });
});
