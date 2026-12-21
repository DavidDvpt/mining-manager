import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { MiningPage } from './MiningPage';

vi.mock('@/modules/runningTransactions', () => ({
  useRunningTransactions: () => ({ openRunningTransactions: vi.fn() }),
}));

const query = vi.hoisted(() => ({
  refetch: vi.fn(),
  isError: false,
  data: { id: 'old' } as { id: string } | undefined,
}));
const toastError = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1MiningCurrent: () => ({
    data: query.data,
    isPending: false,
    isError: query.isError,
    refetch: query.refetch,
  }),
  useGetApiV1Me: () => ({ data: undefined }),
}));
vi.mock('@/modules/miningClaims/useMiningClaimEvents', () => ({
  useMiningClaimEvents: () => () => undefined,
}));

/** Expose the current route to verify sidebar navigation. */
function Location() {
  const location = useLocation();
  return (
    <>
      <output data-testid="location">{location.pathname}</output>
      <output data-testid="session">{location.state?.session?.id}</output>
    </>
  );
}

it('fetches the open session and passes it to the current route', async () => {
  query.refetch.mockResolvedValue({ data: { id: 'fresh' }, isError: false });
  render(
    <MemoryRouter initialEntries={['/mining/list']}>
      <Routes>
        <Route path="/mining" element={<MiningPage />}>
          <Route path="*" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: /current session|session en cours/i }),
  );
  await waitFor(() =>
    expect(screen.getByTestId('location').textContent).toBe(
      '/mining/fresh/current',
    ),
  );
  expect(screen.getByTestId('session').textContent).toBe('fresh');
  expect(query.refetch).toHaveBeenCalled();
});

it('opens the close session submenu from the current session', async () => {
  query.refetch.mockResolvedValue({ data: { id: 'old' }, isError: false });
  render(
    <MemoryRouter initialEntries={['/mining/list']}>
      <Routes>
        <Route path="/mining" element={<MiningPage />}>
          <Route path="*" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: /current session|session actuelle/i }),
  );
  await waitFor(() =>
    expect(screen.getByTestId('location').textContent).toBe(
      '/mining/old/current',
    ),
  );
  const close = await screen.findByRole('link', { name: /close|clôturer/i });
  fireEvent.click(close);
  await waitFor(() =>
    expect(screen.getByTestId('location').textContent).toBe(
      '/mining/old/close',
    ),
  );
  await Promise.resolve();
  expect(screen.getByTestId('location').textContent).toBe('/mining/old/close');
});

it('does not redirect over a submenu navigation while the session fetch is pending', async () => {
  let resolveFetch!: (value: {
    data: { id: string };
    isError: boolean;
  }) => void;
  query.refetch.mockReturnValue(
    new Promise((resolve) => {
      resolveFetch = resolve;
    }),
  );
  render(
    <MemoryRouter initialEntries={['/mining/list']}>
      <Routes>
        <Route path="/mining" element={<MiningPage />}>
          <Route path="*" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: /current session|session actuelle/i }),
  );
  fireEvent.click(screen.getByRole('link', { name: /close|clôturer/i }));
  expect(screen.getByTestId('location').textContent).toBe('/mining/old/close');
  resolveFetch({ data: { id: 'old' }, isError: false });
  await waitFor(() =>
    expect(screen.getByTestId('location').textContent).toBe(
      '/mining/old/close',
    ),
  );
});

it('shows an error toast when fetching the current session fails', async () => {
  toastError.mockClear();
  query.refetch.mockResolvedValue({ isError: true });
  render(
    <MemoryRouter initialEntries={['/mining/list']}>
      <Routes>
        <Route path="/mining" element={<MiningPage />}>
          <Route path="*" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: /current session|session actuelle/i }),
  );
  await waitFor(() => expect(toastError).toHaveBeenCalledOnce());
  expect(screen.getByTestId('location').textContent).toBe('/mining/list');
});

it('shows an error toast when the initial current session request fails', async () => {
  toastError.mockClear();
  query.isError = true;
  query.data = undefined;
  try {
    render(
      <MemoryRouter initialEntries={['/mining/list']}>
        <Routes>
          <Route path="/mining" element={<MiningPage />}>
            <Route path="*" element={<Location />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(toastError).toHaveBeenCalledOnce());
  } finally {
    query.isError = false;
    query.data = { id: 'old' };
  }
});

it('expands the current session menu when opening its route directly', async () => {
  render(
    <MemoryRouter initialEntries={['/mining/old/current']}>
      <Routes>
        <Route path="/mining" element={<MiningPage />}>
          <Route path="*" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  expect(
    (await screen.findByRole('link', { name: /close|clôturer/i })).getAttribute(
      'href',
    ),
  ).toBe('/mining/old/close');
});

it('opens tracker settings from the sidebar on any mining route, without navigating', async () => {
  render(
    <MemoryRouter initialEntries={['/mining/sessions']}>
      <Routes>
        <Route path="/mining" element={<MiningPage />}>
          <Route path="*" element={<Location />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(
    await screen.findByRole('button', { name: /chat tracker|suivi du chat/i }),
  );
  fireEvent.click(
    await screen.findByRole('button', { name: /settings|configuration/i }),
  );
  expect(await screen.findByRole('dialog')).toBeTruthy();
  expect(screen.getByTestId('location').textContent).toBe('/mining/sessions');
});
