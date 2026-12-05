import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
import { getGetApiV1MiningSessionIdClaimsQueryKey } from '@/api/generated/miningManagerAPI';
import type {
  ClaimCollectionResponse,
  ClaimRequest,
  ClaimResponse,
  CreateClaimRequest,
} from '@/api/generated/model';
import { ApiError } from '@/lib/axios/types';
import { ClaimPersistence } from '@/shared/chat-tracker/claims/claim-persistence';
import { MiningChatTracker } from './MiningChatTracker';
import { ClaimsTab } from './cockpitPanel/claim-tab/ClaimsTab';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  subscription:
    vi.fn<({ onEvent }: { onEvent: (event: ChatEvent) => void }) => null>(),
  toast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  append: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/api/mutator/customInstance', () => ({
  customInstance: mocks.request,
}));
vi.mock('@/shared/chat-tracker', () => ({
  ChatTrackerFormModal: mocks.subscription,
}));
vi.mock(
  '@/shared/chat-tracker/mining-chat-journal',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/shared/chat-tracker/mining-chat-journal')
    >()),
    appendMiningChatEntry: mocks.append,
  }),
);
vi.mock('sonner', () => ({
  toast: Object.assign(mocks.toast, {
    success: mocks.success,
    error: mocks.error,
  }),
}));

const sessionId = 'open';
const claimsKey = getGetApiV1MiningSessionIdClaimsQueryKey(sessionId);
const items = [
  { id: 'stone', name: 'Stone', type: 'O' },
  { id: 'oil', name: 'Oil', type: 'E' },
  { id: 'gas', name: 'Gas', type: 'E' },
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

/** Deliver worker-parsed lines to the latest subscriber in their original order. */
function emit(...lines: string[]) {
  const onEvent = mocks.subscription.mock.lastCall?.[0].onEvent;
  assert(onEvent, 'The tracker is subscribed');
  act(() => {
    for (const line of lines) {
      for (const event of parseChatLine(line, {
        categories: { ...chatParserConfig, claims: true, receivedItems: true },
      }))
        onEvent(event);
    }
  });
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
    depth: data.depth == null ? null : String(data.depth),
    latitude: null,
    longitude: null,
    createdAt: '2026-01-01',
    updatedAt: null,
    value: (data.qty * 0.05).toFixed(2),
    depleted: false,
  };
}

/** Mount the real Orval hooks, React Query cache and Claims tab against a controllable API. */
function mountClaims() {
  const rows = new Map<string, ClaimResponse>();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  const persistence = new ClaimPersistence();
  const settings = {
    claimPersistence: persistence,
    trackerRequested: false,
    onTrackerRequestHandled: vi.fn(),
    onTrackerRunningChange: vi.fn(),
    trackerToggleRequested: false,
    onTrackerToggleHandled: vi.fn(),
  };

  /** Create an enriched claim with its own server identifier. */
  const create = vi.fn(async (data: CreateClaimRequest) => {
    const id = `server-${rows.size + 1}`;
    const claim = createdClaim(id, data);
    rows.set(id, claim);
    return claim;
  });

  /** Apply an absolute update to the requested row and return its enriched representation. */
  const patch = vi.fn(async (id: string, data: ClaimRequest) => {
    const original = rows.get(id);
    assert(original, 'The updated claim already exists');
    const qty = data.qty ?? original.qty;
    const claim = {
      ...original,
      qty,
      value: (qty * 0.05).toFixed(2),
      depth: data.depth == null ? original.depth : String(data.depth),
      depleted: data.isDepleted ?? original.depleted,
    };
    rows.set(id, claim);
    return claim;
  });

  mocks.request.mockImplementation(({ url, method, data }) => {
    if (url === '/api/v1/me') return Promise.resolve({ id: 'miner' });
    if (url === '/api/v1/loot/mining') return Promise.resolve(items);
    if (url === claimsKey[0] && method === 'POST') return create(data);
    if (url === claimsKey[0] && method === 'GET') {
      // The server can return a different order when claims share the same creation date.
      return Promise.resolve({
        claims: [...rows.values()].reverse(),
        result: [],
      });
    }
    if (method === 'PATCH' && url.startsWith(`${claimsKey[0]}/`)) {
      return patch(url.slice(claimsKey[0].length + 1), data);
    }
    throw new Error(`Unexpected request ${method} ${url}`);
  });

  /** Render the same session with or without the chat subscription mounted. */
  function session(tracking = true) {
    return (
      <QueryClientProvider client={client}>
        {tracking && (
          <MiningChatTracker sessionId={sessionId} settings={settings} />
        )}
        <ClaimsTab sessionId={sessionId} />
      </QueryClientProvider>
    );
  }

  return {
    ...render(session()),
    session,
    client,
    persistence,
    rows,
    create,
    patch,
  };
}

/** Get the recovery action presented for the most recent failed write. */
function recoveryAction(): () => void {
  const action = mocks.error.mock.lastCall?.[1].action;
  assert(action, 'The failure has a recovery action');
  return action.onClick;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.subscription.mockReturnValue(null);
});

it('creates every Ore and Enmatter claim in order and binds each returned ID through refetches', async () => {
  const { client, persistence, create } = mountClaims();
  await screen.findByText('No open claims.');

  emit(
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

  await waitFor(() => expect(screen.getAllByRole('rowheader')).toHaveLength(5));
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
    screen.getAllByRole('rowheader').map((row) => row.textContent),
  ).toEqual(['Stone', 'Oil', 'Stone', 'Gas', 'Stone']);
  expect(create).toHaveBeenCalledTimes(5);
});

it('retains FIFO extractions during POST, retires only successful depletions, and does not replay on resubscription', async () => {
  const { client, persistence, patch, create, rows, session, rerender } =
    mountClaims();
  let resolve!: (claim: ClaimResponse) => void;
  create.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  emit(mineralDeed, found('Stone'), mineralDeed, found('Stone'));
  await waitFor(() => expect(create).toHaveBeenCalledOnce());

  emit(
    'You received Stone x (2) Value: 0.10 PED',
    'You received Stone x (3) Value: 0.20 PED',
    depleted,
    'You received Stone x (4) Value: 0.19 PED',
    depleted,
  );
  expect(persistence.tracker.active).toMatchObject([
    { status: 'finalizing', quantity: '5', tt: '0.30' },
    { status: 'finalizing', quantity: '4', tt: '0.19' },
  ]);
  expect(patch).not.toHaveBeenCalled();
  expect(screen.queryByRole('rowheader')).toBeNull();

  const first = createdClaim('server-1', { item_id: 'stone', qty: 0 });
  rows.set(first.id, first);
  resolve(first);
  await waitFor(() => expect(persistence.tracker.active).toHaveLength(0));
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
  expect(await screen.findByText('No open claims.')).toBeTruthy();

  rerender(session(false));
  rerender(session(true));
  await act(() => client.invalidateQueries({ queryKey: claimsKey }));
  expect(create).toHaveBeenCalledTimes(2);
  expect(patch).toHaveBeenCalledTimes(2);
});

it('creates a manual claim independently and edits only the depth of a tracked claim', async () => {
  const { persistence, rows, patch } = mountClaims();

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
  await screen.findByRole('rowheader', { name: 'Stone' });
  expect(persistence.tracker.active).toHaveLength(0);

  emit(mineralDeed, found('Stone'), 'You received Stone x (3) Value: 0.15 PED');
  await waitFor(() => expect(screen.getAllByRole('rowheader')).toHaveLength(2));
  fireEvent.click(
    screen.getAllByRole('button', { name: 'Edit depth for Stone' })[1],
  );
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Depth (m)' }), {
    target: { value: '123.4' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText('123.4 m');

  expect(patch.mock.calls).toEqual([['server-2', { depth: 123.4 }]]);
  expect(persistence.tracker.active).toMatchObject([
    { quantity: '3', tt: '0.15', status: 'active' },
  ]);
  emit('You received Stone x (1) Value:', depleted);
  await waitFor(() => expect(screen.getAllByRole('rowheader')).toHaveLength(1));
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
});

it('retries rejected writes and keeps the frozen totals without duplicating either operation', async () => {
  const { persistence, create, patch, rows } = mountClaims();
  create.mockRejectedValueOnce(rejected);
  patch.mockRejectedValueOnce(rejected);

  emit(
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
  expect(persistence.tracker.active).toHaveLength(0);
});

it('keeps an ambiguous POST unbound and reconciles an ambiguous PATCH by its known ID', async () => {
  const { persistence, create, patch, rows } = mountClaims();
  create.mockRejectedValueOnce(timeout);

  emit(mineralDeed, found('Stone'), energyDeed, found('Oil'));
  await waitFor(() =>
    expect(persistence.tracker.active[1].persistedId).toBe('server-1'),
  );
  expect(mocks.error.mock.lastCall?.[1].action).toBeUndefined();
  expect(persistence.tracker.active[0].persistedId).toBeUndefined();

  patch.mockRejectedValueOnce(timeout);
  emit('You received Oil x (4) Value: 0.20 PED', depleted);
  await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(2));
  expect(persistence.tracker.active[1]).toMatchObject({
    status: 'finalizing',
    quantity: '4',
    tt: '0.20',
  });
  act(recoveryAction());
  await waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(3));
  expect(mocks.success).not.toHaveBeenCalled();
  expect(patch).toHaveBeenCalledOnce();

  const oil = rows.get('server-1');
  assert(oil, 'The oil claim is persisted');
  rows.set(oil.id, { ...oil, qty: 4, value: '0.20', depleted: true });
  act(recoveryAction());

  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  expect(create).toHaveBeenCalledTimes(2);
  expect(patch).toHaveBeenCalledOnce();
  expect(persistence.tracker.active).toMatchObject([{ resource: 'Stone' }]);
});

it('journals parsed mining events with a stable claim link and keeps the chat TT local', async () => {
  const { persistence, patch, client, rerender, session } = mountClaims();
  await waitFor(() => {
    expect(client.getQueryData(['/api/v1/me'])).toEqual({ id: 'miner' });
  });
  await screen.findByText('No open claims.');

  emit(
    mineralDeed,
    found('Stone'),
    'You received Stone x (3) Value: 0.17 PED',
    depleted,
  );
  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());

  const scope = { userId: 'miner', sessionId };
  const [{ id: claimId }] = persistence.tracker.finalized;
  expect(mocks.append.mock.calls).toEqual([
    [
      scope,
      expect.objectContaining({
        type: 'item-received',
        item: 'Mineral Resource Deed',
        quantity: '1',
      }),
    ],
    [
      scope,
      expect.objectContaining({
        type: 'claim-found',
        resource: 'Stone',
        claimId,
      }),
    ],
    [
      scope,
      expect.objectContaining({
        type: 'item-received',
        item: 'Stone',
        quantity: '3',
        ttValue: '0.17',
        claimId,
      }),
    ],
    [scope, expect.objectContaining({ type: 'claim-depleted', claimId })],
    [scope, { type: 'claim-linked', claimId, persistedClaimId: 'server-1' }],
  ]);
  expect(patch).toHaveBeenCalledExactlyOnceWith('server-1', {
    qty: 3,
    isDepleted: true,
  });

  rerender(session(false));
  rerender(session(true));
  expect(mocks.append).toHaveBeenCalledTimes(5);
  expect(patch).toHaveBeenCalledOnce();
});
