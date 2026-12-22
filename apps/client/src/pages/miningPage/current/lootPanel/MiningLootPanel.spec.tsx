import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render as renderWithTestingLibrary,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { RefinageModal, RefinageRoute } from '@/modules/refinage';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';
import { MiningLootPanel } from './MiningLootPanel';

function render(ui: ReactElement) {
  const client =
    (ui.props as { client?: QueryClient }).client ?? new QueryClient();
  return renderWithTestingLibrary(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/mining/s/current']}>
          <Routes>
            <Route
              path="/mining/:sessionId/current"
              element={
                <>
                  {children}
                  <Outlet />
                </>
              }
            >
              <Route path=":id/refinage" element={<RefinageRoute />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    ),
  });
}

vi.stubGlobal(
  'ResizeObserver',
  vi.fn(function () {
    return { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
  }),
);
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
  configurable: true,
  value: vi.fn(),
});

const save = vi.fn();
const refine = vi.fn();
const recipeRequest = vi.fn();
const catalogueRequest = vi.fn();
const session = { endedAt: null as string | null };
const stockOptions = vi.fn((id: string) => ({
  queryKey: ['stock', id],
  queryFn: async () => ({ totalQuantity: id === 'a' ? 12 : 0 }),
}));

const externalIngredient = { sessionId: 'another-session', quantity: 25 };
const recipesByItem: Record<
  string,
  Array<{
    id: string;
    result: string;
    resultItem: { name: string };
    requirements: Array<{ itemId: string; quantity: number }>;
  }>
> = {
  a: [
    {
      id: 'recipe',
      result: 'z',
      resultItem: { name: 'Zinc Ingot' },
      requirements: [{ itemId: 'a', quantity: 3 }],
    },
    {
      id: 'alloy-recipe',
      result: 'alloy',
      resultItem: { name: 'Zinc Alloy' },
      requirements: [
        { itemId: 'a', quantity: 1 },
        { itemId: 'external', quantity: 1 },
      ],
    },
  ],
  b: [
    {
      id: 'copper-alloy',
      result: 'copper-alloy-item',
      resultItem: { name: 'Copper Alloy' },
      requirements: [
        { itemId: 'b', quantity: 1 },
        { itemId: 'external', quantity: 2 },
      ],
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  session.endedAt = null;
  externalIngredient.sessionId = 'another-session';
  externalIngredient.quantity = 25;
});
vi.mock('@/api/generated/miningManagerAPI', () => ({
  getGetApiV1MiningCurrentQueryKey: () => ['current'],
  getGetApiV1MiningSessionsQueryKey: () => ['sessions'],
  getGetApiV1MiningSessionIdLinesQueryKey: () => ['lines'],
  getGetApiV1LotsItemIdQueryKey: (id: string) => ['stock', id],
  getGetApiV1LotsItemIdQueryOptions: (id: string) => stockOptions(id),
  getGetApiV1LotsUnstackableItemItemIdQueryKey: () => ['refiner-lots'],
  getGetApiV1LotsUnstackableItemItemIdQueryOptions: () => ({
    queryKey: ['refiner-lots'],
    queryFn: async () => [
      {
        id: 'tool-lot',
        item: { id: 'tool', name: 'Test Refiner', imgId: null },
      },
    ],
  }),
  getGetApiV1RefinersStockQueryKey: () => ['refiner-stock'],
  getGetApiV1StorageMaterialStockQueryKey: () => ['material-stock'],
  getGetApiV1StorageMaterialMaterialIdStockQueryKey: (id: string) => [
    'material-stock',
    id,
  ],
  useGetApiV1Refiners: () => ({
    data: [
      {
        id: 'tool',
        name: 'Test Refiner',
        imgId: null,
        economy: { decay: '0.01' },
      },
    ],
  }),
  getGetApiV1RefinageRecipeOriginIdQueryKey: (id: string) => ['recipes', id],
  useGetApiV1StorageMaterialStock: () => ({
    data: { a: 12 },
    isPending: false,
  }),
  useGetApiV1RefinageRecipeOriginId: (id: string) => {
    recipeRequest(id);
    return { data: recipesByItem[id] ?? [] };
  },
  usePostApiV1RefinageRefine: () => ({ mutateAsync: refine }),
  useGetApiV1LootMining: (params: object) => {
    catalogueRequest(params);
    return {
      data: [
        { id: 'a', name: 'Zinc Ore', type: 'O', value: null },
        { id: 'c', name: 'A Ore', imgId: 42, type: 'PICK_UP', value: null },
        { id: 'd', name: 'Iron Ore', imgId: 1, type: 'O', value: null },
        { id: 'e', name: 'Oil Ore', imgId: 1, type: 'E', value: null },
        { id: 'f', name: 'Mixed Ore', imgId: 1, type: 'E/O', value: null },
      ],
    };
  },
  useGetApiV1MiningSessionIdLines: () => ({
    data: [
      {
        id: 'l1',
        type: 'PRODUCED',
        itemId: 'a',
        sessionId: 's',
        session,
        item: { name: 'Zinc Ore' },
        qty: 3,
        materialType: 'Ore',
        unitTt: '0.1',
        refinable: true,
      },
      {
        id: 'l2',
        type: 'PRODUCED',
        itemId: 'b',
        sessionId: 's',
        session,
        item: { name: 'Copper Ingot' },
        qty: 2,
        materialType: 'Refined Ore',
        unitTt: '0.2',
        refinable: true,
      },
      {
        id: 'outside',
        sessionId: externalIngredient.sessionId,
        session: { endedAt: null },
        itemId: 'external',
        item: { name: 'External Catalyst' },
        qty: externalIngredient.quantity,
        refinable: false,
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

/** Select a recipe and its refiner through the shared form fields. */
async function selectRefiner(): Promise<void> {
  fireEvent.click(screen.getByRole('radio', { name: /Zinc Ingot/ }));
  await waitFor(() =>
    expect(
      screen.getByRole<HTMLButtonElement>('combobox', { name: 'Refiner' })
        .disabled,
    ).toBe(false),
  );
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Refiner' }), {
    key: 'ArrowDown',
  });
  fireEvent.click(screen.getByRole('option', { name: /Test Refiner/ }));
}

it('opens the shared refinement form from Loot and only submits valid mining quantities', async () => {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <MiningLootPanel sessionId="s" searchType="E" />
    </QueryClientProvider>,
  );

  const icon = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Refine Zinc Ore',
  });
  await waitFor(() => expect(icon.disabled).toBe(false));
  fireEvent.click(icon);
  const dialog = screen.getByRole('dialog', { name: 'Refine' });
  const primaryRecipe = within(dialog).getByRole('radio', {
    name: /Zinc Ingot/,
  });
  expect(primaryRecipe.textContent).toContain('Max: 1');
  expect(
    within(dialog)
      .getByRole('radio', { name: /Zinc Alloy/ })
      .hasAttribute('disabled'),
  ).toBe(true);
  expect(stockOptions).not.toHaveBeenCalled();

  await selectRefiner();
  const quantity = within(dialog).getByRole('spinbutton', {
    name: 'Produced quantity',
  });
  const confirm = within(dialog).getByRole('button', { name: 'Confirm' });
  const form = confirm.closest('form');
  if (!form) throw new Error('The confirmation button must belong to the form');

  fireEvent.change(quantity, { target: { value: '2' } });
  expect((quantity as HTMLInputElement).validity.rangeOverflow).toBe(true);
  fireEvent.submit(form);
  expect(
    await within(dialog).findByText(/exceed available stock/i),
  ).toBeTruthy();
  expect(refine).not.toHaveBeenCalled();

  fireEvent.change(quantity, { target: { value: '1' } });
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(refine).toHaveBeenCalledExactlyOnceWith({
      data: {
        scope: 'mining',
        mining_session_id: 's',
        source_line_id: 'l1',
        recipe_id: 'recipe',
          refiner_lot_id: 'tool-lot',
        quantity: 1,
      },
    }),
  );
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['lines'] });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('offers refinement from the line flag and requests recipes only once it opens', () => {
  render(<MiningLootPanel sessionId="s" searchType="E" />);

  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Refine External Catalyst',
    }).disabled,
  ).toBe(true);
  const icon = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Refine Copper Ingot',
  });
  expect(icon.disabled).toBe(false);
  expect(recipeRequest).not.toHaveBeenCalled();

  fireEvent.click(icon);
  expect(recipeRequest).toHaveBeenCalledWith('b');
  expect(recipeRequest).not.toHaveBeenCalledWith('a');
});

it('blocks a recipe in the form until this session holds every ingredient', () => {
  externalIngredient.sessionId = 's';
  externalIngredient.quantity = 1;
  const { unmount } = render(
    <MiningLootPanel sessionId="s" searchType="E" />,
  );
  /** Open the form and read the only recipe that uses copper. */
  const openRecipe = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Refine Copper Ingot' }));
    return within(screen.getByRole('dialog')).getByRole('radio', {
      name: /Copper Alloy/,
    });
  };

  const blocked = openRecipe();
  expect(blocked.textContent).toContain('Max: 0');
  expect(blocked.hasAttribute('disabled')).toBe(true);
  unmount();

  externalIngredient.quantity = 2;
  render(<MiningLootPanel sessionId="s" searchType="E" />);
  expect(openRecipe().hasAttribute('disabled')).toBe(false);
});

it.each([
  ['E', ['A Ore', 'Mixed Ore', 'Oil Ore']],
  ['O', ['A Ore', 'Iron Ore', 'Mixed Ore']],
  ['OE', ['A Ore', 'Iron Ore', 'Mixed Ore', 'Oil Ore']],
] as const)('suggests the loot of a %s search', (searchType, names) => {
  render(<MiningLootPanel sessionId="s" searchType={searchType} />);

  expect(catalogueRequest).toHaveBeenCalledWith({ search_type: 'OE' });
  fireEvent.change(
    screen.getByRole('combobox', { name: 'Search mining loot' }),
    { target: { value: 'ore' } },
  );
  expect(
    screen.getAllByRole('option').map((option) => option.textContent),
  ).toEqual(names);
});

it('disables the refinement action for closed mining sessions', () => {
  session.endedAt = '2026-01-01';
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MiningLootPanel sessionId="s" searchType="E" />
    </QueryClientProvider>,
  );

  const icon = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Refine Zinc Ore',
  });
  expect(icon.disabled).toBe(true);
  fireEvent.click(icon);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('still refines inventory using the stock quantities and refiner lot', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RefinageModal
        source={{
          scope: 'stock',
          itemRow: {
            id: 'a',
            name: 'Zinc Ore',
            kind: 'material',
            imageUrl: null,
            isRare: false,
            isUntradeable: false,
            tt: null,
            decay: null,
            stock: 8,
            details: { type: { id: 'ore', name: 'Ore' } },
          },
        }}
        onCancel={vi.fn()}
      />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Max: 4')).toBeTruthy();
  await waitFor(() =>
    expect(
      screen
        .getByRole('radio', { name: /Zinc Ingot/ })
        .hasAttribute('disabled'),
    ).toBe(false),
  );
  await selectRefiner();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

  await waitFor(() =>
    expect(refine).toHaveBeenCalledExactlyOnceWith({
      data: {
        scope: 'stock',
        recipe_id: 'recipe',
        refiner_lot_id: 'tool-lot',
        quantity: 4,
      },
    }),
  );
});
