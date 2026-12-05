import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { MiningSessionCurrent } from './MiningSessionCurrent';

const query = vi.hoisted(() => ({ useCurrent: vi.fn() }));
const tracker = vi.hoisted(() => ({ render: vi.fn() }));
vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1MiningCurrent: query.useCurrent,
  getGetApiV1MiningCurrentQueryKey: () => ['mining-current'],
  useGetApiV1LootMining: () => ({}),
  useGetApiV1Me: () => ({}),
  getGetApiV1MiningSessionIdClaimsQueryKey: () => ['claims'],
  usePostApiV1MiningSessionIdClaims: () => ({}),
  usePatchApiV1MiningSessionIdClaimsClaimId: () => ({}),
}));
vi.mock('@/shared/chat-tracker', () => ({
  ChatTrackerFormModal: tracker.render,
}));
vi.mock('./closeSession/CloseSessionModal', () => ({
  CloseSessionModal: ({ onCancel }: { onCancel: () => void }) => (
    <button onClick={onCancel}>Annuler la clôture</button>
  ),
}));
vi.mock('./current/CurrentMiningLoot', () => ({
  CurrentMiningLoot: ({ session }: { session: { id: string } }) => (
    <div>Loot {session.id}</div>
  ),
}));
vi.mock('./current/cockpitPanel/MiningCockpit', () => ({
  MiningCockpit: ({ session }: { session: { id: string } | null }) => (
    <div>Cockpit {session?.id ?? 'unavailable'}</div>
  ),
}));

/** Mount the session route with optional navigation state. */
function renderSession(state?: object) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter
        initialEntries={[{ pathname: '/mining/open/current', state }]}
      >
        <Routes>
          <Route
            path="/mining/:sessionId/current"
            element={<MiningSessionCurrent />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  query.useCurrent.mockReset();
  tracker.render.mockClear();
});

it('uses the matching navigation state without refetching on mount', () => {
  const session = { id: 'open' };
  query.useCurrent.mockImplementation(({ query: options }) => ({
    data: options.initialData,
    isPending: false,
    isError: false,
  }));
  renderSession({ session });
  expect(query.useCurrent).toHaveBeenCalledWith({
    query: {
      queryKey: ['mining-current'],
      initialData: session,
      refetchOnMount: false,
    },
  });
  expect(screen.getByText('Loot open')).toBeTruthy();
  expect(screen.getByText('Cockpit open')).toBeTruthy();
  expect(tracker.render.mock.calls[0]?.[0]).toMatchObject({
    categories: { claims: true, receivedItems: true, globals: true },
    onEvent: expect.any(Function),
  });
});

it('loads the current session when state is absent or belongs to another URL', () => {
  query.useCurrent.mockReturnValue({
    data: { id: 'open' },
    isPending: false,
    isError: false,
  });
  renderSession({ session: { id: 'other' } });
  expect(query.useCurrent).toHaveBeenCalledWith({
    query: {
      queryKey: ['mining-current'],
      initialData: undefined,
      refetchOnMount: true,
    },
  });
  expect(screen.getByText('Loot open')).toBeTruthy();
});

it('does not display a different current session for the requested ID', () => {
  query.useCurrent.mockReturnValue({
    data: { id: 'other' },
    isPending: false,
    isError: false,
  });
  renderSession();
  expect(screen.queryByText('Loot other')).toBeNull();
  expect(screen.getByText('Cockpit unavailable')).toBeTruthy();
});

it('opens the close modal from its route and returns to the session on cancel', () => {
  query.useCurrent.mockReturnValue({
    data: { id: 'open' },
    isPending: false,
    isError: false,
  });
  render(
    <MemoryRouter initialEntries={['/mining/open/close']}>
      <Routes>
        <Route
          path="/mining/:sessionId/close"
          element={<MiningSessionCurrent close />}
        />
        <Route
          path="/mining/:sessionId/current"
          element={<div>Session actuelle</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('Cockpit open')).toBeTruthy();
  expect(tracker.render).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Annuler la clôture' }));
  expect(screen.getByText('Session actuelle')).toBeTruthy();
});
