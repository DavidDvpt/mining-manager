import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import MiningSessionCurrent from '../../MiningSessionCurrent';

const hooks = vi.hoisted(() => ({
  missing: false,
  increment: vi.fn(),
  recover: vi.fn(),
}));

vi.mock('@/shared/hooks/useMiningEnhancerInventory', () => ({
  useMiningEnhancerInventory: () => ({
    enhancers: [
      {
        id: 'enhancer',
        name: 'Depth Enhancer',
        details: { tool: 'FINDER', socket: 1 },
      },
    ],
    stock: { enhancer: 7 },
    isPending: false,
    isError: false,
  }),
}));

vi.mock('../MiningChatTracker', () => ({ MiningChatTracker: () => null }));
vi.mock('../CurrentMiningLoot', () => ({ CurrentMiningLoot: () => null }));

vi.mock('@/api/generated/miningManagerAPI', () => ({
  getGetApiV1MiningCurrentQueryKey: () => ['mining-current'],
  getGetApiV1MiningSessionIdClaimsQueryKey: () => ['claims'],
  usePostApiV1MiningSessionIdClaims: () => ({}),
  usePatchApiV1MiningSessionIdClaimsClaimId: () => ({}),
  useGetApiV1LootMining: () => ({}),
  useGetApiV1MiningSessionIdClaims: () => ({
    data: { claims: [], result: [] },
    isSuccess: true,
  }),
  usePostApiV1MiningSessionIdEnhancersItemIdConsume: () => ({
    mutate: hooks.increment,
  }),
  usePutApiV1MiningSessionIdEnhancersRecover: () => ({ mutate: hooks.recover }),
  useGetApiV1MiningSessionIdLines: () => ({
    data: [{ id: 'line', materialType: 'Refined Ore', qty: 10, unitTt: '2' }],
  }),
  useGetApiV1ValuationsMiningSessionIdLots: () => ({
    data: { lots: [{ originLineId: 'line', generatedSellProfit: '3' }] },
  }),
  useGetApiV1MiningCurrent: () => ({
    data: {
      id: 'open',
      cost: { tt: '10', ttc: '12' },
      searchType: 'EO',
      enhancerRecoveryRequired: hooks.missing,
      clics: 150,
      finder: [{ item: { name: 'Finder F-105', imgId: 23 }, tier: 4 }],
      finderTier: 2,
      finderAmplifiers: [{ item: { name: 'Level 2 Amplifier', imgId: 24 } }],
      excavators: [
        {
          id: 'excavator-1',
          item: { name: 'Excavator 1', imgId: 25 },
          tier: 1,
        },
        {
          id: 'excavator-2',
          item: { name: 'Excavator 2', imgId: 26 },
          tier: 3,
        },
      ],
      finderEnhancers: hooks.missing
        ? []
        : [
            {
              socket: 1,
              item: { id: 'enhancer', name: 'Depth Enhancer', imgId: 42 },
              quantity: 0,
              stock: 7,
            },
          ],
      excavatorEnhancers: hooks.missing
        ? []
        : [
            {
              socket: 2,
              item: { id: 'speed-enhancer', name: 'Speed Enhancer', imgId: 43 },
              quantity: 3,
              stock: 3,
            },
          ],
    },
  }),
}));

/** Render the cockpit with an isolated client cache and the mocked open session. */
function renderCockpit() {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/mining/open/current']}>
        <Routes>
          <Route path="/mining" element={<MiningSessionCurrent />}>
            <Route path=":sessionId/current" element={null} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it('shows stock and usage, records one use, and switches to Claims', () => {
  hooks.missing = false;
  renderCockpit();

  const session = screen.getByRole('tabpanel', { name: 'Tools' });
  expect(within(session).getByText('150 clicks')).toBeTruthy();
  expect(within(session).getByText('Finder F-105 T2')).toBeTruthy();
  expect(within(session).getByText('Level 2 Amplifier')).toBeTruthy();
  const finderSockets = within(session).getByRole('list', { name: 'Finder' });
  const [socket] = within(finderSockets).getAllByRole('listitem');
  expect(within(finderSockets).getAllByRole('listitem')).toHaveLength(1);
  expect(within(socket).getByText('S1')).toBeTruthy();
  expect(
    within(socket).getByRole('img', { name: 'Depth Enhancer' }),
  ).toBeTruthy();
  expect(within(socket).getByText('7 / 0')).toBeTruthy();
  expect(
    (
      within(socket).getByRole('button', {
        name: 'Remove one used enhancer for Depth Enhancer',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(
    within(socket).getByRole('button', {
      name: 'Record one used enhancer for Depth Enhancer',
    }),
  );
  expect(hooks.increment).toHaveBeenCalledWith({
    sessionId: 'open',
    itemId: 'enhancer',
    data: { quantity: 1 },
  });

  const excavatorSockets = within(session).getByRole('list', {
    name: 'Excavators',
  });
  const slots = within(excavatorSockets).getAllByRole('listitem');
  expect(slots).toHaveLength(1);
  const excavationSocket = slots[0];
  expect(within(excavationSocket).getByText('S2')).toBeTruthy();
  expect(
    within(excavationSocket).getByRole('img', { name: 'Speed Enhancer' }),
  ).toBeTruthy();
  expect(within(excavationSocket).getByText('3 / 3')).toBeTruthy();
  fireEvent.click(
    within(excavationSocket).getByRole('button', {
      name: 'Remove one used enhancer for Speed Enhancer',
    }),
  );
  expect(hooks.increment).toHaveBeenCalledWith({
    sessionId: 'open',
    itemId: 'speed-enhancer',
    data: { quantity: -1 },
  });
  expect(
    (
      within(excavationSocket).getByRole('button', {
        name: 'Record one used enhancer for Speed Enhancer',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(session.querySelectorAll('img[alt=""]')).toHaveLength(4);
  expect(session.textContent).toMatch(
    /150 clicks.*Finder F-105 T2.*Level 2 Amplifier.*S1.*0.*Excavator 1 T1.*Excavator 2 T3.*S2.*3/,
  );
  expect(within(session).queryByText('Finder', { exact: true })).toBeNull();
  expect(within(session).queryByText('Excavators', { exact: true })).toBeNull();

  fireEvent.click(screen.getByRole('tab', { name: 'Valuations' }));
  const valuations = screen.getByRole('tabpanel', { name: 'Valuations' });
  expect(valuations.textContent).toMatch(/Cost.*10.*12.*Earned.*20.*23/);
  expect(valuations.textContent).toMatch(/Ore.*100.00%.*20.*23/);
  expect(within(valuations).queryByText('Enmatter')).toBeNull();
  expect(within(valuations).queryByText('Treasure')).toBeNull();
  expect(within(valuations).queryByText('Others')).toBeNull();
  expect(valuations.textContent).toMatch(
    /TT result.*\+10.*200.00%.*TTC result.*11.*191.67%/,
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Claims' }));
  expect(screen.getByRole('tabpanel', { name: 'Claims' })).toBeTruthy();
  expect(screen.getByText('No open claims.')).toBeTruthy();
  expect(screen.queryByRole('tabpanel', { name: 'Tools' })).toBeNull();
});

it('asks for confirmation and restores selected enhancers with their absolute usage', async () => {
  hooks.missing = true;
  renderCockpit();

  expect(screen.getByText(/counters were lost/)).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox', { name: 'Socket 1' }), {
    target: { value: 'enhancer' },
  });
  fireEvent.change(
    screen.getByRole('spinbutton', { name: 'Socket 1 · Used' }),
    { target: { value: '2' } },
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm quantities used' }),
  );

  await waitFor(() =>
    expect(hooks.recover).toHaveBeenCalledWith({
      sessionId: 'open',
      data: { quantities: { enhancer: 2 } },
    }),
  );
});
