import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { SummaryTab } from './SummaryTab';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/api/mutator/customInstance', () => ({
  customInstance: mocks.request,
}));

class TestResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
vi.stubGlobal('ResizeObserver', TestResizeObserver);

const doubleSearchLines = [
  { id: 'ore', materialType: 'Ore', qty: 15, unitTt: '1' },
  { id: 'enmatter', materialType: 'Enmatter', qty: 5, unitTt: '1' },
];
const claim = {
  sessionId: 'open',
  itemId: 'stone',
  qty: 4,
  isHof: false,
  depth: '150.0',
  latitude: null,
  longitude: null,
  value: '98.76',
  depositSize: { romanSize: 'IV' },
};
const claims = [
  {
    ...claim,
    id: 'open-claim',
    depleted: false,
    item: { id: 'stone', name: 'Iron Stone', imgId: null },
  },
  {
    ...claim,
    id: 'depleted-claim',
    depleted: true,
    item: { id: 'oil', name: 'Crude Oil', imgId: null },
  },
];

beforeEach(() => {
  mocks.request.mockReset();
});

/** Render the tab for a session with the given search, cost and produced lines. */
function renderSummary({
  searchType = 'EO',
  cost = { tt: '10', ttc: '12' },
  lines = doubleSearchLines,
  sessionClaims = claims,
}: {
  searchType?: string;
  cost?: { tt: string; ttc: string };
  lines?: unknown[];
  sessionClaims?: unknown[];
} = {}) {
  mocks.request.mockImplementation(({ url }: { url: string }) => {
    if (url.endsWith('/lines')) return Promise.resolve(lines);
    if (url.endsWith('/claims'))
      return Promise.resolve({ claims: sessionClaims, result: [] });
    if (url.endsWith('/lots'))
      return Promise.resolve({
        lots: [{ originLineId: 'ore', generatedSellProfit: '4' }],
      });
    return Promise.resolve([]);
  });
  const session = {
    id: 'open',
    searchType,
    cost,
  } as CurrentMiningSessionResponse;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SummaryTab session={session} />
    </QueryClientProvider>,
  );
}

/** Read the values shown next to a summary label. */
function values(label: string) {
  const row = screen.getByRole('rowheader', { name: label }).closest('tr');
  return [...(row?.querySelectorAll('td') ?? [])].map(
    (cell) => cell.textContent,
  );
}

it('shows cost, earnings, result and return in TT and TTC, with the split of a double search', async () => {
  renderSummary();

  expect(await screen.findAllByText('200.00%')).toHaveLength(2);
  expect(values('Search type')).toEqual(['Enmatter / Ore']);
  expect(values('Enmatter / Ore')).toEqual(['25.00% / 75.00%']);
  expect(values('Cost')).toEqual(['10', '12']);
  expect(values('Earned')).toEqual(['20', '24']);
  expect(values('Result')).toEqual(['+10', '+12']);
  expect(values('Earned / cost')).toEqual(['200.00%', '200.00%']);
});

it('shows a loss as a negative result', async () => {
  renderSummary({ cost: { tt: '30', ttc: '40' } });

  await screen.findByText('-10');
  expect(values('Result')).toEqual(['-10', '-16']);
  expect(values('Earned / cost')).toEqual(['66.67%', '60.00%']);
});

it('hides the split for a single search and dashes the return without a cost', async () => {
  renderSummary({ searchType: 'O', cost: { tt: '0', ttc: '0' } });

  await screen.findByText('20');
  expect(values('Earned / cost')).toEqual(['—', '—']);
  expect(
    screen.queryByRole('rowheader', { name: 'Enmatter / Ore' }),
  ).toBeNull();
});

it('dashes both shares of a double search that produced nothing', async () => {
  renderSummary({ lines: [] });

  expect(await screen.findAllByText('0.00%')).toHaveLength(2);
  expect(values('Enmatter / Ore')).toEqual(['— / —']);
});

it('lists only open claims, without their TT value, and lets the user edit them', async () => {
  renderSummary();

  await screen.findByText('Iron Stone');
  const list = screen.getByRole('table', { name: 'Open claims' });
  const cells = within(list).getAllByRole('cell');
  expect(cells.slice(1, 4).map((cell) => cell.textContent)).toEqual([
    'Iron Stone',
    'IV',
    '150',
  ]);
  expect(cells).toHaveLength(6);
  expect(list.textContent).not.toContain('98');
  expect(screen.queryByText('Crude Oil')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Add claim' })).toBeNull();
  expect(within(list).getByRole('button', { name: 'Set depth' })).toBeTruthy();

  fireEvent.click(
    within(list).getByRole('button', { name: 'Edit Iron Stone claim' }),
  );
  expect(screen.getByRole('dialog')).toBeTruthy();
});

it('shows only the title when every claim is depleted', async () => {
  renderSummary({ sessionClaims: [claims[1]] });

  await waitFor(() => expect(screen.queryByText('Loading claims…')).toBeNull());
  expect(screen.getByRole('heading', { name: 'Open claims' })).toBeTruthy();
  expect(screen.queryByRole('table', { name: 'Open claims' })).toBeNull();
  expect(screen.queryByText('No open claims.')).toBeNull();
});
