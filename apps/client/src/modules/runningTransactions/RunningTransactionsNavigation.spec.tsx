import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/router/AppRouter';
import { RunningTransactionsProvider } from './RunningTransactionsProvider';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/api/mutator/customInstance', () => ({ customInstance: request }));

function LocationProbe() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

function renderRoute(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  render(
    <QueryClientProvider client={client}>
      <RunningTransactionsProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRouter />
          <LocationProbe />
        </MemoryRouter>
      </RunningTransactionsProvider>
    </QueryClientProvider>,
  );
  return client;
}

const runningRequests = () =>
  request.mock.calls.filter(
    ([config]) => config.url === '/api/v1/transaction/running',
  );

beforeEach(() => {
  request.mockImplementation(async ({ url }: { url: string }) => {
    if (url === '/api/v1/me') return { pseudo: 'Test user' };
    if (url === '/api/v1/mining/current') return null;
    if (url === '/api/v1/valuations/summary') return { stock: [] };
    if (url.endsWith('/stock')) return {};
    return [];
  });
});

afterEach(() => {
  cleanup();
  request.mockReset();
});

describe('global running transactions navigation', () => {
  it.each(['/mining/sessions', '/items/materials', '/'])(
    'opens and closes the same modal without navigating from %s',
    async (path) => {
      const client = renderRoute(path);
      const button = await screen.findByRole('button', {
        name: 'Running transactions',
      });
      expect(runningRequests()).toHaveLength(0);
      expect(screen.queryByRole('dialog')).toBeNull();

      fireEvent.click(button);
      const dialog = await screen.findByRole('dialog', {
        name: 'Running transactions',
      });
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
      expect(
        await within(dialog).findByText('No running transactions.'),
      ).toBeTruthy();
      expect(screen.getByTestId('location').textContent).toBe(path);

      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByTestId('location').textContent).toBe(path);
      await client.invalidateQueries({
        queryKey: ['/api/v1/transaction/running'],
      });
      expect(runningRequests()).toHaveLength(1);

      fireEvent.click(button);
      await waitFor(() => expect(runningRequests()).toHaveLength(2));
    },
  );

  it('treats the removed running transactions URL like any unknown route', async () => {
    renderRoute('/items/running-transactions');
    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe('/'),
    );
    expect(
      await screen.findByRole('button', { name: 'Running transactions' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: 'Running transactions' }),
    ).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(runningRequests()).toHaveLength(0);
  });
});
