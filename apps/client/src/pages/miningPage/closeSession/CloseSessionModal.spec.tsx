import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { getGetApiV1MiningSessionsQueryKey } from '@/api/generated/miningManagerAPI';
import type { CurrentMiningSessionResponse } from '@/api/generated/model';
import { CloseSessionModal } from './CloseSessionModal';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock('@/api/mutator/customInstance', () => ({
  customInstance: mocks.request,
}));
vi.mock('sonner', () => ({
  toast: { success: mocks.success, error: mocks.error },
}));

const session = {
  id: 'open',
  cost: { tt: '10', ttc: '12' },
  consumedLines: [],
  finder: [],
  finderAmplifiers: [],
  excavators: [],
  finderEnhancers: [],
  excavatorEnhancers: [],
} as unknown as CurrentMiningSessionResponse;

/** Expose the current route to verify the redirection. */
function Location() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

/** Render the modal over a cached sessions list and confirm the closing. */
async function confirmClosing(close: () => Promise<unknown>) {
  mocks.request.mockImplementation(({ method }: { method: string }) =>
    method === 'PATCH' ? close() : Promise.resolve([]),
  );
  const client = new QueryClient();
  client.setQueryData(getGetApiV1MiningSessionsQueryKey(), []);
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/mining/open/close']}>
        <CloseSessionModal session={session} onCancel={vi.fn()} />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Close session' }));
  return client;
}

beforeEach(() => {
  vi.clearAllMocks();
});

it('opens a refreshed sessions list once the session is closed', async () => {
  const client = await confirmClosing(() => Promise.resolve({}));

  await waitFor(() =>
    expect(screen.getByTestId('location').textContent).toBe('/mining/sessions'),
  );
  expect(mocks.success).toHaveBeenCalledOnce();
  expect(
    client.getQueryState(getGetApiV1MiningSessionsQueryKey())?.isInvalidated,
  ).toBe(true);
});

it('stays on the closing form when the server refuses it', async () => {
  await confirmClosing(() => Promise.reject(new Error('Refused')));

  await waitFor(() => expect(mocks.error).toHaveBeenCalledOnce());
  expect(screen.getByTestId('location').textContent).toBe('/mining/open/close');
  expect(screen.getByRole('dialog')).toBeTruthy();
});
