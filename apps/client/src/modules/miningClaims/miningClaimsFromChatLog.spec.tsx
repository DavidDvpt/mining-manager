import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ClaimRequest,
  ClaimResponse,
  CreateClaimRequest,
} from '@/api/generated/model';
import { useGetApiV1MiningCurrent } from '@/api/generated/miningManagerAPI';
import { ChatTrackerStatus } from '@/modules/chatTracker';
import { saveTrackerPreferences } from '@/modules/chatTracker/chatTrackerStorage';
import {
  fakeChatLog,
  systemLine,
} from '@/modules/chatTracker/testing/fakeChatLog';
import { MiningClaimTracking } from './MiningClaimTracking';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  toast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
  /** Answer of GET /mining/current. */
  current: vi.fn(),
}));
vi.mock('@/api/mutator/customInstance', () => ({
  customInstance: mocks.request,
}));
vi.mock('sonner', () => ({
  toast: Object.assign(mocks.toast, {
    success: mocks.success,
    error: mocks.error,
    dismiss: mocks.dismiss,
  }),
}));

class TestResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

const sessionId = 'open';
const claimsUrl = `/api/v1/mining/${sessionId}/claims`;
const catalogue = [
  { id: 'iron', name: 'Iron Stone', type: 'O' },
  { id: 'oil', name: 'Oil', type: 'E' },
  { id: 'lysterium', name: 'Lysterium Stone', type: 'O' },
];
const line = {
  oreDeed: systemLine('You received Mineral Resource Deed x (1) Value:'),
  enmatterDeed: systemLine(
    'You received Energy Matter Resource Deed x (1) Value:',
  ),
  claim: (resource: string) =>
    systemLine(`You have claimed a resource! (${resource})`),
  item: (resource: string, quantity: number, tt: string) =>
    systemLine(`You received ${resource} x (${quantity}) Value: ${tt} PED`),
  depleted: systemLine('This resource is depleted'),
};

/** In-memory claims API: POST creates, PATCH updates, GET lists. */
function claimsApi() {
  const rows = new Map<string, ClaimResponse>();
  const create = vi.fn((data: CreateClaimRequest): ClaimResponse => {
    const item = catalogue.find((entry) => entry.id === data.item_id);
    if (!item) throw new Error(`Unknown item ${data.item_id}`);
    const claim = {
      id: `server-${rows.size + 1}`,
      sessionId,
      itemId: item.id,
      item: { id: item.id, name: item.name },
      isHof: false,
      qty: data.qty,
      depth: null,
      createdAt: `2026-01-01T00:00:0${rows.size}`,
      value: '0',
      depleted: false,
    } as ClaimResponse;
    rows.set(claim.id, claim);
    return claim;
  });
  const patch = vi.fn((id: string, data: ClaimRequest): ClaimResponse => {
    const claim = {
      ...rows.get(id)!,
      qty: data.qty ?? 0,
      depleted: Boolean(data.isDepleted),
    };
    rows.set(id, claim);
    return claim;
  });

  mocks.request.mockImplementation(async ({ url, method, data }) => {
    if (url === '/api/v1/me') return { id: 'miner' };
    if (url === '/api/v1/mining/current') return mocks.current();
    if (url === '/api/v1/loot/mining') return catalogue;
    if (url === claimsUrl && method === 'POST') return create(data);
    if (url === claimsUrl && method === 'GET')
      return { claims: [...rows.values()], result: [] };
    if (method === 'PATCH' && url.startsWith(`${claimsUrl}/`))
      return patch(url.slice(claimsUrl.length + 1), data);
    if (url.startsWith(`/api/v1/mining/${sessionId}/lines`)) return [];
    throw new Error(`Unexpected request ${method} ${url}`);
  });

  /** Resource name of a server claim, for readable assertions. */
  const resourceOf = (id: string) => rows.get(id)?.item.name;
  return { rows, create, patch, resourceOf };
}

/** Mount the mining consumer the way MiningPage does. */
function MiningTracker() {
  const current = useGetApiV1MiningCurrent();
  return (
    <MiningClaimTracking sessionId={current.data?.id}>
      <ChatTrackerStatus />
    </MiningClaimTracking>
  );
}

/** Let promises settle and advance the reader's polling timer. */
async function settle(ms = 0) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

/** Retry an assertion while background writes settle. */
async function until(assertion: () => void) {
  for (let attempt = 0; ; attempt++) {
    try {
      assertion();
      return;
    } catch (error) {
      if (attempt > 50) throw error;
      await settle(10);
    }
  }
}

type Delivery = 'one read' | 'several reads';

/** Append lines to chat.log and let the reader pick them up in one or several reads. */
async function write(
  log: ReturnType<typeof fakeChatLog>,
  delivery: Delivery,
  ...lines: string[]
) {
  if (delivery === 'one read') {
    log.append(...lines);
    await settle(1000);
    return;
  }
  for (const entry of lines) {
    log.append(entry);
    await settle(1000);
  }
}

/** Start the tracker on a remembered chat.log, as after a reconnection. */
async function startTracking(
  log = fakeChatLog(`${line.claim('Old history')}\n`),
) {
  await saveTrackerPreferences('miner', { file: log.handle, enabled: true });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MiningTracker />
    </QueryClientProvider>,
  );
  await until(() =>
    expect(screen.getByRole('status').textContent).toBe('Tracker active'),
  );
  return Object.assign(log, { leave: view.unmount });
}

const depletedToasts = () =>
  mocks.success.mock.calls.map(([message]) => message as string);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('showOpenFilePicker', vi.fn());
  vi.clearAllMocks();
  localStorage.clear();
  mocks.current.mockReset().mockResolvedValue({ id: sessionId });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe.each<Delivery>(['one read', 'several reads'])(
  'claims read from chat.log (%s)',
  (delivery) => {
    it('creates one claim and closes it with the extracted total', async () => {
      const api = claimsApi();
      const log = await startTracking();

      await write(
        log,
        delivery,
        line.oreDeed,
        line.claim('Iron Stone'),
        line.item('Iron Stone', 2, '0.10'),
        line.item('Iron Stone', 3, '0.20'),
        line.depleted,
      );

      await until(() => expect(mocks.success).toHaveBeenCalledOnce());
      expect(api.create).toHaveBeenCalledExactlyOnceWith({
        item_id: 'iron',
        qty: 0,
        is_hof: false,
      });
      expect(api.patch.mock.calls).toEqual([
        ['server-1', { qty: 5, isDepleted: true }],
      ]);
      expect(depletedToasts()[0]).toContain('Iron Stone');
      expect(depletedToasts()[0]).toContain('5');
      expect(depletedToasts()[0]).toContain('0.30');
      expect(mocks.toast).toHaveBeenCalledOnce();
      expect(mocks.error).not.toHaveBeenCalled();
    });

    it('tracks a claim whose item names are bracketed, as the game writes them', async () => {
      const api = claimsApi();
      const log = await startTracking();

      await write(
        log,
        delivery,
        systemLine('You received [Mineral Resource Deed] x (1) Value: 0 PED'),
        line.claim('Lysterium Stone'),
      );
      await until(() => expect(api.create).toHaveBeenCalledOnce());
      expect(api.rows.get('server-1')).toMatchObject({
        itemId: 'lysterium',
        depleted: false,
        qty: 0,
      });

      const extractions = [
        [36, '0.36'],
        [36, '0.36'],
        [35, '0.35'],
        [36, '0.36'],
        [30, '0.3'],
        [45, '0.45'],
        [39, '0.39'],
        [36, '0.36'],
        [20, '0.2'],
      ] as const;
      await write(
        log,
        delivery,
        ...extractions.map(([quantity, tt]) =>
          line.item('[Lysterium Stone]', quantity, tt),
        ),
      );
      expect(api.patch).not.toHaveBeenCalled();

      await write(log, delivery, line.depleted);
      await until(() => expect(mocks.success).toHaveBeenCalledOnce());
      expect(api.create).toHaveBeenCalledOnce();
      expect(api.patch.mock.calls).toEqual([
        ['server-1', { qty: 313, isDepleted: true }],
      ]);
      expect(depletedToasts()[0]).toContain('313');
      expect(depletedToasts()[0]).toContain('3.13');
      expect(mocks.error).not.toHaveBeenCalled();
    });

    it('closes two simultaneous claims one by one, on the last extraction', async () => {
      const api = claimsApi();
      const log = await startTracking();

      await write(
        log,
        delivery,
        line.oreDeed,
        line.claim('Iron Stone'),
        line.enmatterDeed,
        line.claim('Oil'),
        line.item('Iron Stone', 2, '0.10'),
        line.item('Oil', 4, '0.40'),
        line.item('Iron Stone', 1, '0.05'),
        line.depleted,
      );

      await until(() => expect(api.patch).toHaveBeenCalledOnce());
      expect(api.create.mock.calls.map(([data]) => data.item_id)).toEqual([
        'iron',
        'oil',
      ]);
      expect(api.patch.mock.calls).toEqual([
        ['server-1', { qty: 3, isDepleted: true }],
      ]);
      expect(api.resourceOf('server-1')).toBe('Iron Stone');
      expect(api.rows.get('server-2')?.depleted).toBe(false);

      await write(log, delivery, line.item('Oil', 1, '0.10'), line.depleted);

      await until(() => expect(api.patch).toHaveBeenCalledTimes(2));
      expect(api.patch.mock.calls).toEqual([
        ['server-1', { qty: 3, isDepleted: true }],
        ['server-2', { qty: 5, isDepleted: true }],
      ]);
      expect(api.resourceOf('server-2')).toBe('Oil');
      await until(() => expect(mocks.success).toHaveBeenCalledTimes(2));
      expect(depletedToasts()[0]).toContain('Iron Stone');
      expect(depletedToasts()[1]).toContain('Oil');
      expect(mocks.error).not.toHaveBeenCalled();
    });

    it.each([
      ['in deed order', ['Iron Stone', 'Oil']],
      ['in reverse order', ['Oil', 'Iron Stone']],
    ])(
      'tracks two claims found %s after two consecutive deeds',
      async (_, resources) => {
        const api = claimsApi();
        const log = await startTracking();

        await write(
          log,
          delivery,
          line.item('[Mineral Resource Deed]', 1, '0'),
          line.item('[Energy Matter Resource Deed]', 1, '0'),
          ...resources.map(line.claim),
        );
        await until(() => expect(api.create).toHaveBeenCalledTimes(2));
        const types = { 'Iron Stone': 'Ore', Oil: 'Enmatter' };
        expect(mocks.toast.mock.calls.map(([message]) => message)).toEqual(
          resources.map(
            (resource) =>
              `Claim found: ${resource} (${types[resource as keyof typeof types]})`,
          ),
        );

        await write(
          log,
          delivery,
          line.item('[Iron Stone]', 2, '0.10'),
          line.depleted,
          line.item('[Oil]', 4, '0.40'),
          line.depleted,
        );
        await until(() => expect(mocks.success).toHaveBeenCalledTimes(2));
        expect(
          api.patch.mock.calls.map(([id, data]) => [
            api.resourceOf(id),
            data.qty,
          ]),
        ).toEqual([
          ['Iron Stone', 2],
          ['Oil', 4],
        ]);
        expect(mocks.error).not.toHaveBeenCalled();
      },
    );

    it('ignores a second depletion with no extraction in between', async () => {
      const api = claimsApi();
      const log = await startTracking();

      await write(
        log,
        delivery,
        line.oreDeed,
        line.claim('Iron Stone'),
        line.enmatterDeed,
        line.claim('Oil'),
        line.item('Iron Stone', 2, '0.10'),
        line.depleted,
        line.depleted,
      );

      await until(() => expect(mocks.success).toHaveBeenCalledOnce());
      await settle(1000);
      expect(api.patch.mock.calls).toEqual([
        ['server-1', { qty: 2, isDepleted: true }],
      ]);
      expect(api.rows.get('server-2')).toMatchObject({
        depleted: false,
        qty: 0,
      });
    });
  },
);

it('never sends the lines already in chat.log when tracking starts', async () => {
  const api = claimsApi();
  const log = fakeChatLog(
    [line.oreDeed, line.claim('Iron Stone'), line.depleted].join('\n') + '\n',
  );
  await saveTrackerPreferences('miner', { file: log.handle, enabled: true });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MiningTracker />
    </QueryClientProvider>,
  );
  await until(() =>
    expect(screen.getByRole('status').textContent).toBe('Tracker active'),
  );
  await settle(1000);
  expect(api.create).not.toHaveBeenCalled();
  expect(mocks.toast).not.toHaveBeenCalled();
});

describe('claims opened without relying on the deed', () => {
  it.each([
    ['without a deed', [line.claim('Iron Stone')]],
    ['before its deed', [line.claim('Iron Stone'), line.oreDeed]],
    [
      'with another item after its deed',
      [line.oreDeed, line.item('[Oil]', 1, '0.10'), line.claim('Iron Stone')],
    ],
  ])('creates the claim %s', async (_, lines) => {
    const api = claimsApi();
    const log = await startTracking();
    await write(log, 'one read', ...lines);
    await until(() => expect(api.create).toHaveBeenCalledOnce());
    expect(api.create.mock.calls[0][0].item_id).toBe('iron');
    expect(mocks.toast).toHaveBeenCalledOnce();
    expect(mocks.error).not.toHaveBeenCalled();
  });
});

it('gives extractions of one resource to its oldest open claim first', async () => {
  const api = claimsApi();
  const log = await startTracking();
  await write(
    log,
    'one read',
    line.claim('Iron Stone'),
    line.claim('Iron Stone'),
    line.item('[Iron Stone]', 5, '0.65'),
    line.depleted,
    line.item('[Iron Stone]', 4, '0.52'),
    line.depleted,
  );
  await until(() => expect(mocks.success).toHaveBeenCalledTimes(2));
  expect(api.patch.mock.calls).toEqual([
    ['server-1', { qty: 5, isDepleted: true }],
    ['server-2', { qty: 4, isDepleted: true }],
  ]);
});

it('sends nothing between the discovery and the depletion', async () => {
  const api = claimsApi();
  const log = await startTracking();
  await write(log, 'one read', line.claim('Iron Stone'));
  await until(() => expect(api.create).toHaveBeenCalledOnce());
  await settle(1000);
  const requests = mocks.request.mock.calls.length;
  await write(
    log,
    'several reads',
    line.item('[Iron Stone]', 2, '0.26'),
    line.item('[Iron Stone]', 3, '0.39'),
  );
  expect(mocks.request).toHaveBeenCalledTimes(requests);
  expect(mocks.toast).toHaveBeenCalledOnce();
});

describe('count kept across a reload', () => {
  /** Extract 2 units of an open claim, leave the page and come back with an empty cache. */
  async function reloadAfterTwoUnits() {
    const api = claimsApi();
    const log = await startTracking();
    await write(
      log,
      'one read',
      line.claim('Iron Stone'),
      line.item('[Iron Stone]', 2, '0.26'),
    );
    await until(() => expect(localStorage).toHaveLength(1));
    log.leave();
    return { api, log: await startTracking(log) };
  }

  it('adds the next extractions to the saved total', async () => {
    const { api, log } = await reloadAfterTwoUnits();
    await write(
      log,
      'one read',
      line.item('[Iron Stone]', 3, '0.39'),
      line.depleted,
    );
    await until(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(api.create).toHaveBeenCalledOnce();
    expect(api.patch.mock.calls).toEqual([
      ['server-1', { qty: 5, isDepleted: true }],
    ]);
    expect(depletedToasts()[0]).toContain('0.65');
    expect(localStorage).toHaveLength(0);
  });

  it('closes the claim when the depletion comes first', async () => {
    const { api, log } = await reloadAfterTwoUnits();
    await write(log, 'one read', line.depleted);
    await until(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(api.patch.mock.calls).toEqual([
      ['server-1', { qty: 2, isDepleted: true }],
    ]);
  });

  it('ignores a claim closed on the server meanwhile', async () => {
    const { api, log } = await reloadAfterTwoUnits();
    api.rows.set('server-1', { ...api.rows.get('server-1')!, depleted: true });
    await write(
      log,
      'one read',
      line.item('[Iron Stone]', 3, '0.39'),
      line.depleted,
    );
    await settle(1000);
    expect(api.patch).not.toHaveBeenCalled();
    expect(localStorage).toHaveLength(0);
  });
});

describe('without a known session', () => {
  it('shows one message, then records claims once a session is open', async () => {
    const api = claimsApi();
    mocks.current.mockResolvedValue(null);
    const log = await startTracking();
    await write(
      log,
      'one read',
      line.claim('Iron Stone'),
      line.item('[Iron Stone]', 2, '0.26'),
      line.depleted,
      line.claim('Oil'),
    );
    await until(() => expect(mocks.error).toHaveBeenCalledTimes(2));
    // The shared id makes Sonner update a single toast.
    expect(new Set(mocks.error.mock.calls.map(([, { id }]) => id)).size).toBe(
      1,
    );
    expect(mocks.error.mock.calls[0][0]).toContain('No open mining session');
    expect(api.create).not.toHaveBeenCalled();

    mocks.current.mockResolvedValue({ id: sessionId });
    await write(
      log,
      'one read',
      line.claim('Oil'),
      line.item('[Oil]', 4, '0.40'),
      line.depleted,
    );
    await until(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(api.patch.mock.calls).toEqual([
      ['server-1', { qty: 4, isDepleted: true }],
    ]);
    expect(mocks.dismiss).toHaveBeenCalled();
  });

  it('keeps the events received while the session is loading', async () => {
    const api = claimsApi();
    let open!: (session: { id: string }) => void;
    mocks.current.mockReturnValue(
      new Promise((resolve) => {
        open = resolve;
      }),
    );
    const log = await startTracking();
    await write(
      log,
      'one read',
      line.claim('Iron Stone'),
      line.item('[Iron Stone]', 2, '0.26'),
      line.depleted,
    );
    expect(api.create).not.toHaveBeenCalled();
    open({ id: sessionId });
    await until(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(mocks.current).toHaveBeenCalledOnce();
    expect(api.patch.mock.calls).toEqual([
      ['server-1', { qty: 2, isDepleted: true }],
    ]);
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it('reports a failed check and tries again on the next discovery', async () => {
    const api = claimsApi();
    mocks.current.mockRejectedValue(new Error('Network'));
    const log = await startTracking();
    await write(log, 'one read', line.claim('Iron Stone'));
    await until(() => expect(mocks.error).toHaveBeenCalledOnce());
    expect(mocks.error.mock.calls[0][0]).toContain('Unable to load');

    mocks.current.mockResolvedValue({ id: sessionId });
    await write(log, 'one read', line.claim('Oil'));
    await until(() => expect(api.create).toHaveBeenCalledOnce());
    expect(api.create.mock.calls[0][0].item_id).toBe('oil');
  });
});
