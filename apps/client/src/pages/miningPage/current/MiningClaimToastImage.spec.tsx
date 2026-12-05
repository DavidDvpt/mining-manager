import { act, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import { expect, it, vi } from 'vitest';
import { MiningClaimToastImage } from './MiningClaimToastImage';

vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1LootMining: () => ({
    data: [{ name: 'Gazzurdite Stone', imgId: 1544 }],
  }),
}));

it('renders the catalogue image inside a real Sonner toast', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Toaster expand />
    </QueryClientProvider>,
  );
  act(() => {
    toast('Claim found', {
      icon: <MiningClaimToastImage resource="Gazzurdite Stone" />,
    });
  });
  const image = await screen.findByRole('img', { name: 'Gazzurdite Stone' });
  expect(image.getAttribute('src')).toContain('1544');
  expect(image.getAttribute('loading')).toBe('eager');
});
