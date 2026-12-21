import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  chatParserConfig,
  parseChatLine,
  type ChatEvent,
} from '@em-app/workers';
import { assert, beforeEach, expect, it, vi } from 'vitest';
import {
  getGetApiV1MiningSessionIdClaimsQueryKey,
  getGetApiV1MiningSessionIdLinesQueryKey,
} from '@/api/generated/miningManagerAPI';
import type {
  ClaimCollectionResponse,
  ClaimRequest,
  ClaimResponse,
  CreateClaimRequest,
} from '@/api/generated/model';
import { ApiError } from '@/lib/axios/types';
import type { ClaimPersistence } from '@/modules/miningClaims/claim-persistence';
import { useMiningClaimEvents } from '@/modules/miningClaims/useMiningClaimEvents';
import { ClaimsTab } from './current/cockpitPanel/claim-tab/ClaimsTab';
import { MiningLootPanel } from './current/lootPanel/MiningLootPanel';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  onEvent: undefined as ((event: ChatEvent) => void) | undefined,
  persistences: [] as ClaimPersistence[],
  toast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock('@/api/mutator/customInstance', () => ({
  customInstance: mocks.request,
}));
/** Record each session's persistence so tests can inspect its claims. */
vi.mock('@/modules/miningClaims/claim-persistence', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/modules/miningClaims/claim-persistence')
    >();
  class RecordedPersistence extends actual.ClaimPersistence {
    constructor(sessionId: string) {
      super(sessionId);
      mocks.persistences.push(this);
    }
  }
  return { ...actual, ClaimPersistence: RecordedPersistence };
});
vi.mock('sonner', () => ({
  toast: Object.assign(mocks.toast, {
    success: mocks.success,
    error: mocks.error,
    dismiss: vi.fn(),
  }),
}));

const sessionId = 'open';
const claimsKey = getGetApiV1MiningSessionIdClaimsQueryKey(sessionId);
const lootKey = getGetApiV1MiningSessionIdLinesQueryKey(sessionId);
const items = [
  { id: 'stone', name: 'Stone', type: 'O' },
  { id: 'oil', name: 'Oil', type: 'E' },
  { id: 'gas', name: 'Gas', type: 'E' },
  { id: 'scales', name: 'Angel Scales', type: 'E/O' },
  { id: 'ignored', name: 'Stone', type: 'PICK_UP' },
];
const mineralDeed = 'You received Mineral Resource Deed x (1) Value:';
const energyDeed = 'You received Energy Matter Resource Deed x (1) Value:';
const depleted = 'This resource is depleted';
const rejected = new ApiError({
  status: 422,
  kind: 'http',
  message: 'Rejected',
});
const timeout = new ApiError({
  status: 0,
  kind: 'timeout',
  message: 'Timed out',
});

/** Mount the hook the way MiningPage does and expose its latest handler. */
function MiningClaimEvents({ sessionId }: { sessionId: string }) {
  mocks.onEvent = useMiningClaimEvents(sessionId);
  return null;
}

/** The persistence owned by the hook for the mounted session. */
function currentPersistence(): ClaimPersistence {
  const persistence = mocks.persistences.at(-1);
  assert(persistence, 'The hook owns a persistence for the session');
  return persistence;
}

/** Deliver worker-parsed lines to the latest subscriber in their original order. */
async function emit(...lines: string[]) {
  const onEvent = mocks.onEvent;
  assert(onEvent, 'The tracker is subscribed');
  await act(async () => {
    for (const line of lines) {
      for (const event of parseChatLine(line, {
        categories: { ...chatParserConfig, claims: true, receivedItems: true },
      }))
        onEvent(event);
    }
  });
}

/** Read the accessible claim edit actions in the order shown by the Claims tab. */
function claimActions() {
  return within(screen.getByRole('table', { name: 'Claims' })).queryAllByRole(
    'button',
    { name: /^Edit .* claim$/ },
  );
}

/** Build a discovery line for the same parser that consumes the live log. */
function found(resource: string) {
  return `You have claimed a resource! (${resource})`;
}

/** Build the enriched API response for a newly persisted claim. */
function createdClaim(id: string, data: CreateClaimRequest): ClaimResponse {
  const item = items.find((entry) => entry.id === data.item_id);
  assert(item, 'The requested item belongs to the catalogue');
  return {
    id,
    sessionId,
    itemId: item.id,
    item: {
      id: item.id,
      name: item.name,
      imgId: null,
      nexusId: null,
      weight: null,
      isUntradeable: null,
      isRare: null,
      isActive: null,
      nexusUrl: null,
      description: null,
      createdAt: null,
      updatedAt: null,
    },
    isHof: data.is_hof ?? false,
    qty: data.qty,
    // The API always returns one decimal.
    depth: data.depth == null ? null : Number(data.depth).toFixed(1),
    latitude: null,
    longitude: null,
    createdAt: '2026-01-01',
    updatedAt: null,
    value: (data.qty * 0.05).toFixed(2),
    depleted: false,
  };
}

/** Mount the real Orval hooks, Claims tab and Loot cache against a controllable API. */
function mountClaims() {
  const rows = new Map<string, ClaimResponse>();
  const loot = new Map<string, number>();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });

  /** Create an enriched claim with its own server identifier. */
  const create = vi.fn(async (data: CreateClaimRequest) => {
    const id = `server-${rows.size + 1}`;
    const claim = createdClaim(id, data);
    rows.set(id, claim);
    return claim;
  });

  /** Simulate the existing server write, adding the claim quantity on each depletion PATCH. */
  async function applyPatch(id: string, data: ClaimRequest) {
    const original = rows.get(id);
    assert(original, 'The updated claim already exists');
    const qty = data.qty ?? original.qty;
    const claim = {
      ...original,
      qty,
      value: (qty * 0.05).toFixed(2),
      depth:
        data.depth == null ? original.depth : Number(data.depth).toFixed(1),
      depleted: data.isDepleted ?? original.depleted,
    };
    if (data.isDepleted) {
      loot.set(claim.itemId, (loot.get(claim.itemId) ?? 0) + qty);
    }
    rows.set(id, claim);
    return claim;
  }

  const patch = vi.fn(applyPatch);

  mocks.request.mockImplementation(({ url, method, data }) => {
    if (url === '/api/v1/me') return Promise.resolve({ id: 'miner' });
    if (url === '/api/v1/loot/mining') return Promise.resolve(items);
    if (url === claimsKey[0] && method === 'POST') return create(data);
    if (url === lootKey[0] && method === 'GET') {
      return Promise.resolve(
        [...loot].map(([itemId, qty]) => ({
          id: itemId,
          itemId,
          item: items.find((item) => item.id === itemId),
          qty,
          unitTt: '0.05',
        })),
      );
    }
    if (url === claimsKey[0] && method === 'GET') {
      // The server returns claims in creation order.
      return Promise.resolve({ claims: [...rows.values()], result: [] });
    }
    if (method === 'PATCH' && url.startsWith(`${claimsKey[0]}/`)) {
      return patch(url.slice(claimsKey[0].length + 1), data);
    }
    throw new Error(`Unexpected request ${method} ${url}`);
  });

  /** Render the session; unmounting the hook drops its persistence, as leaving the page does. */
  function session(tracking = true) {
    return (
      <QueryClientProvider client={client}>
        {tracking && <MiningClaimEvents sessionId={sessionId} />}
        <ClaimsTab sessionId={sessionId} />
        <MiningLootPanel sessionId={sessionId} searchType="OE" />
      </QueryClientProvider>
    );
  }

  const view = render(session(), { wrapper: MemoryRouter });
  return {
    ...view,
    session,
    client,
    persistence: currentPersistence(),
    rows,
    create,
    patch,
    applyPatch,
    loot,
  };
}

/** Get the recovery action presented for the most recent failed write. */
function recoveryAction(): () => void {
  const action = mocks.error.mock.lastCall?.[1].action;
  assert(action, 'The failure has a recovery action');
  return action.onClick;
}

class TestResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
vi.stubGlobal('ResizeObserver', TestResizeObserver);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mocks.onEvent = undefined;
  mocks.persistences.length = 0;
});

it('creates every Ore and Enmatter claim in order and binds each returned ID through refetches', async () => {
  const { client, persistence, create } = mountClaims();
  await screen.findByText('No open claims.');
  const claimsTable = screen
    .getByText('No open claims.')
    .closest('[role="table"]');
  expect(claimsTable?.querySelector('[role="columnheader"]')).toBeNull();

  await emit(
    mineralDeed,
    found('Stone'),
    energyDeed,
    found('Oil'),
    mineralDeed,
    found('Stone'),
    energyDeed,
    found('Gas'),
    mineralDeed,
    found('Stone'),
  );

  await waitFor(() => expect(claimActions()).toHaveLength(5));
  expect(create.mock.calls.map(([data]) => data)).toEqual(
    ['stone', 'oil', 'stone', 'gas', 'stone'].map((item_id) => ({
      item_id,
      qty: 0,
      is_hof: false,
    })),
  );
  expect(
    persistence.tracker.active.map(({ persistedId, type }) => [
      persistedId,
      type,
    ]),
  ).toEqual([
    ['server-1', 'Ore'],
    ['server-2', 'Enmatter'],
    ['server-3', 'Ore'],
    ['server-4', 'Enmatter'],
    ['server-5', 'Ore'],
  ]);
  await act(() => client.invalidateQueries({ queryKey: claimsKey }));
  expect(
    claimActions().map((button) => button.getAttribute('aria-label')),
  ).toEqual(
    ['Stone', 'Gas', 'Stone', 'Oil', 'Stone'].map(
      (resource) => `Edit ${resource} claim`,
    ),
  );
  expect(create).toHaveBeenCalledTimes(5);
});

it('reports a resource missing from the catalogue and still tracks the next claim', async () => {
  const { create } = mountClaims();
  await emit(found('Unknown'), found('Angel Scales'));

  await waitFor(() => expect(create).toHaveBeenCalledOnce());
  expect(create.mock.calls[0][0]).toMatchObject({ item_id: 'scales' });
  expect(mocks.error).toHaveBeenCalledOnce();
  expect(mocks.error.mock.calls[0][0]).toContain('Unknown');
  expect(mocks.toast.mock.calls.map(([message]) => message)).toEqual([
    'Claim found: Angel Scales (Enmatter)',
  ]);
});

it('retains FIFO extractions during POST, retires only successful depletions, and does not replay after a remount', async () => {
  const { client, persistence, patch, create, rows, session, rerender } =
    mountClaims();
  let resolve!: (claim: ClaimResponse) => void;
  create.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  await emit(mineralDeed, found('Stone'), mineralDeed, found('Stone'));
  await waitFor(() => expect(create).toHaveBeenCalledOnce());

  await emit(
    'You received Stone x (2) Value: 0.10 PED',
    'You received Stone x (3) Value: 0.20 PED',
    depleted,
    'You received Stone x (4) Value: 0.19 PED',
    depleted,
    depleted,
  );
  expect(persistence.tracker.active).toMatchObject([
    { status: 'finalizing', quantity: '5', tt: '0.30' },
    { status: 'finalizing', quantity: '4', tt: '0.19' },
  ]);
  expect(patch).not.toHaveBeenCalled();
  expect(claimActions()).toHaveLength(0);

  const first = createdClaim('server-1', { item_id: 'stone', qty: 0 });
  rows.set(first.id, first);
  resolve(first);
  expect(await screen.findByLabelText('TT: 0.45')).toBeTruthy();
  expect(persistence.tracker.active).toHaveLength(0);
  expect(patch.mock.calls).toEqual([
    ['server-1', { qty: 5, isDepleted: true }],
    ['server-2', { qty: 4, isDepleted: true }],
  ]);
  expect(mocks.success.mock.calls.map(([message]) => message)).toEqual([
    expect.stringContaining('5 extracted · 0.30 PED'),
    expect.stringContaining('4 extracted · 0.19 PED'),
  ]);
  expect(
    client.getQueryData<ClaimCollectionResponse>(claimsKey)?.claims,
  ).toMatchObject([
    { id: 'server-1', depleted: true, qty: 5, value: '0.25' },
    { id: 'server-2', depleted: true, qty: 4, value: '0.20' },
  ]);
  expect(claimActions()).toHaveLength(2);

  await act(() => client.invalidateQueries({ queryKey: claimsKey }));
  await act(() => client.invalidateQueries({ queryKey: lootKey }));
  expect(screen.getByLabelText('Quantity: 9')).toBeTruthy();

  rerender(session(false));
  rerender(session(true));
  const reloaded = currentPersistence();
  expect(reloaded).not.toBe(persistence);
  await emit(depleted);
  expect(reloaded.tracker.active).toHaveLength(0);
  expect(create).toHaveBeenCalledTimes(2);
  expect(patch).toHaveBeenCalledTimes(2);
});

it('creates a manual claim independently and edits only the depth of a tracked claim', async () => {
  const { persistence, rows, patch, loot } = mountClaims();
  await emit(depleted);

  const addClaim = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Add claim',
  });
  await waitFor(() => expect(addClaim.disabled).toBe(false));
  fireEvent.click(addClaim);
  const form = screen.getByRole('dialog');
  fireEvent.change(within(form).getByRole('spinbutton', { name: 'Quantity' }), {
    target: { value: '12' },
  });
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
  await screen.findByRole('button', { name: 'Edit Stone claim' });
  expect(persistence.tracker.active).toHaveLength(0);

  await emit(
    mineralDeed,
    found('Stone'),
    'You received Stone x (3) Value: 0.15 PED',
  );
  await waitFor(() => expect(claimActions()).toHaveLength(2));
  fireEvent.click(screen.getAllByRole('button', { name: 'Set depth' })[0]);
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Depth (m)' }), {
    target: { value: '123.4' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText('123');

  expect(patch.mock.calls).toEqual([['server-2', { depth: 123.4 }]]);
  expect(loot.size).toBe(0);
  expect(persistence.tracker.active).toMatchObject([
    { quantity: '3', tt: '0.15', status: 'active' },
  ]);
  await emit('You received Stone x (1) Value:', depleted);
  expect(await screen.findByLabelText('Quantity: 4')).toBeTruthy();
  expect(claimActions()).toHaveLength(2);
  expect(patch.mock.lastCall).toEqual([
    'server-2',
    { qty: 4, isDepleted: true },
  ]);
  expect(rows.get('server-1')).toMatchObject({ qty: 12, depleted: false });
  expect(rows.get('server-2')).toMatchObject({
    qty: 4,
    depleted: true,
    depth: '123.4',
  });

  fireEvent.click(screen.getAllByRole('button', { name: 'Set depth' })[0]);
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Depth (m)' }), {
    target: { value: '150' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText('150');
  expect(patch.mock.lastCall).toEqual(['server-2', { depth: 150 }]);
  expect(loot.get('stone')).toBe(4);
});

it('retries rejected writes and keeps the frozen totals without duplicating either operation', async () => {
  const { persistence, create, patch, rows, loot } = mountClaims();
  create.mockRejectedValueOnce(rejected);
  patch.mockRejectedValueOnce(rejected);

  await emit(
    energyDeed,
    found('Oil'),
    'You received Oil x (4) Value: 0.20 PED',
    depleted,
  );
  await waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
  expect(rows.size).toBe(0);
  expect(persistence.tracker.active).toMatchObject([
    { status: 'finalizing', quantity: '4', tt: '0.20' },
  ]);
  const retryCreate = recoveryAction();
  act(() => {
    retryCreate();
    retryCreate();
  });

  await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(2));
  expect(rows.size).toBe(1);
  expect(loot.size).toBe(0);
  expect(mocks.success).not.toHaveBeenCalled();
  expect(persistence.tracker.active).toMatchObject([
    {
      persistedId: 'server-1',
      status: 'finalizing',
      quantity: '4',
      tt: '0.20',
    },
  ]);
  const retryUpdate = recoveryAction();
  act(() => {
    retryUpdate();
    retryUpdate();
  });

  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  expect(create).toHaveBeenCalledTimes(2);
  expect(patch.mock.calls).toEqual([
    ['server-1', { qty: 4, isDepleted: true }],
    ['server-1', { qty: 4, isDepleted: true }],
  ]);
  expect(rows.get('server-1')).toMatchObject({ qty: 4, depleted: true });
  expect(loot.get('oil')).toBe(4);
  expect(persistence.tracker.active).toHaveLength(0);
});

it('names the resource when the server refuses a claim because the session was closed elsewhere', async () => {
  const { create, rows } = mountClaims();
  create.mockRejectedValueOnce(
    new ApiError({ status: 409, kind: 'http', message: 'Closed' }),
  );
  await emit(found('Stone'));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
  expect(mocks.error.mock.calls[0][0]).toBe(
    'The server rejected the creation of the Stone claim.',
  );
  expect(rows.size).toBe(0);
});

it('keeps an ambiguous POST unbound and verifies a committed PATCH by its known ID without adding Loot twice', async () => {
  const { persistence, create, patch, applyPatch, loot } = mountClaims();
  create.mockRejectedValueOnce(timeout);

  await emit(mineralDeed, found('Stone'), energyDeed, found('Oil'));
  await waitFor(() =>
    expect(persistence.tracker.active[1].persistedId).toBe('server-1'),
  );
  expect(mocks.error.mock.lastCall?.[1].action).toBeUndefined();
  expect(persistence.tracker.active[0].persistedId).toBeUndefined();

  /** Commit the claim and Loot, then simulate losing the response. */
  patch.mockImplementationOnce(async (id, data) => {
    await applyPatch(id, data);
    throw timeout;
  });
  await emit('You received Oil x (4) Value: 0.20 PED', depleted);
  await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(2));
  expect(persistence.tracker.active[1]).toMatchObject({
    status: 'finalizing',
    quantity: '4',
    tt: '0.20',
  });
  expect(loot.get('oil')).toBe(4);
  act(recoveryAction());

  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  expect(create).toHaveBeenCalledTimes(2);
  expect(patch).toHaveBeenCalledOnce();
  expect(loot.get('oil')).toBe(4);
  expect(await screen.findByLabelText('TT: 0.20')).toBeTruthy();
  expect(persistence.tracker.active).toMatchObject([{ resource: 'Stone' }]);
});

it('shows a claim found before the list is loaded above the older ones', async () => {
  const { rows, session, rerender, client } = mountClaims();
  await screen.findByText('No open claims.');
  rerender(
    <QueryClientProvider client={client}>
      <MiningClaimEvents sessionId={sessionId} />
    </QueryClientProvider>,
  );
  client.removeQueries({ queryKey: claimsKey });
  for (const [id, item_id] of [
    ['old-1', 'oil'],
    ['old-2', 'gas'],
  ])
    rows.set(id, createdClaim(id, { item_id, qty: 0 }));

  await emit(mineralDeed, found('Stone'));
  await waitFor(() => expect(rows.size).toBe(3));
  rerender(session());

  await waitFor(() => expect(claimActions()).toHaveLength(3));
  expect(
    claimActions().map((button) => button.getAttribute('aria-label')),
  ).toEqual(['Edit Stone claim', 'Edit Gas claim', 'Edit Oil claim']);
});

it('edits coordinates, closes a tracked claim by hand once, and stops following it', async () => {
  const { patch, loot, persistence } = mountClaims();
  await screen.findByText('No open claims.');
  await emit(mineralDeed, found('Stone'));
  const field = (name: string) => screen.getByRole('spinbutton', { name });
  const edit = async (values: Record<string, string>, deplete = false) => {
    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit Stone claim' }),
    );
    for (const [name, value] of Object.entries(values))
      fireEvent.change(field(name), { target: { value } });
    if (deplete)
      fireEvent.click(screen.getByRole('checkbox', { name: 'Depleted' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  };

  await emit('You received Stone x (1) Value: 0.05 PED');
  expect(localStorage).toHaveLength(1);
  await edit({ Quantity: '7', Latitude: '61500', Longitude: '75200' }, true);
  expect(patch.mock.lastCall?.[1]).toEqual({
    item_id: 'stone',
    qty: 7,
    depth: null,
    latitude: 61500,
    longitude: 75200,
    isDepleted: true,
  });
  expect(await screen.findByLabelText('Quantity: 7')).toBeTruthy();
  expect(persistence.tracker.active).toHaveLength(0);
  expect(localStorage).toHaveLength(0);

  await emit('You received Stone x (2) Value: 0.10 PED', depleted);
  expect(patch).toHaveBeenCalledOnce();

  await edit({ 'Depth (m)': '120.5' });
  expect(patch.mock.lastCall?.[1]).not.toHaveProperty('isDepleted');
  expect(loot.get('stone')).toBe(7);

  fireEvent.click(screen.getByRole('button', { name: 'Edit Stone claim' }));
  expect(
    screen.getByRole<HTMLButtonElement>('checkbox', { name: 'Depleted' })
      .disabled,
  ).toBe(true);
});
