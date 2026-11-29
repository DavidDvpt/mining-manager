import { render, screen, within } from '@testing-library/react';
import { vi, it, expect } from 'vitest';
import { MiningSessionsList } from './MiningSessionsList';

vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1MiningSessions: () => ({
    isPending: false,
    isError: false,
    data: [
      {
        id: 'open',
        endedAt: null,
        finderName: 'Finder A',
        amplifier: true,
        finderEnhancer: false,
        clics: 10,
        costTt: '100',
        costTtc: '120',
        gainTt: '80',
        gainTtc: '120',
      },
      {
        id: 'closed',
        endedAt: '2026-01-01',
        finderName: 'Finder B',
        amplifier: false,
        finderEnhancer: true,
        clics: 20,
        costTt: '50',
        costTtc: '60',
        gainTt: '25',
        gainTtc: '30',
      },
    ],
  }),
}));

it('shows current and closed sessions with profit, return and weighted totals', () => {
  render(<MiningSessionsList />);
  const rows = screen.getAllByRole('row');
  expect(within(rows[1]).getByText(/Finder A/)).toBeTruthy();
  expect(within(rows[1]).getByText('80.00%')).toBeTruthy();
  expect(within(rows[2]).getByText('-30')).toBeTruthy();
  expect(rows[1].className).toContain('positive');
  expect(rows[2].className).toContain('negative');
  expect(within(rows[3]).getByText('70.00%')).toBeTruthy();
  expect(within(rows[3]).getByText('-30').className).toContain('totalNegative');
  expect(within(rows[3]).getByText('70.00%').className).toContain(
    'totalNegative',
  );
  expect(within(rows[3]).getAllByText('150')[0].className).not.toContain('totalPositive');
  expect(within(rows[3]).getByText('-45').className).toContain('totalNegative');
  expect(rows[3].parentElement?.getAttribute('role')).toBe('rowgroup');
});
