import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { MiningPage } from './MiningPage';

const query = vi.hoisted(() => ({ refetch: vi.fn() }));
vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1MiningCurrent: () => ({
    data: { id: 'old' },
    isPending: false,
    isError: false,
    refetch: query.refetch,
  }),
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

it('fetches the current session again before opening its current page', async () => {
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
  expect(query.refetch).toHaveBeenCalledOnce();
  expect(screen.getByTestId('session').textContent).toBe('fresh');
});
