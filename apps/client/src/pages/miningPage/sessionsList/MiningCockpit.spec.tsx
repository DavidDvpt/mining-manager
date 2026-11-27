import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import MiningPageContent from '../MiningPageContent';

vi.mock('@/api/generated/miningManagerAPI', () => ({
  useGetApiV1MiningCurrent: () => ({
    data: {
      id: 'open',
      clics: 150,
      finder: [{ item: { name: 'Finder F-105', imgId: 23 }, tier: 4 }],
      finderTier: 2,
      finderAmplifiers: [{ item: { name: 'Level 2 Amplifier', imgId: 24 } }],
      excavators: [
        {
          id: 'excavator-1',
          item: { name: 'Excavator 1', imgId: 25 },
          tier: 1,
        },
        {
          id: 'excavator-2',
          item: { name: 'Excavator 2', imgId: 26 },
          tier: 3,
        },
      ],
      finderEnhancers: [
        {
          socket: 1,
          item: { id: 'enhancer', name: 'Depth Enhancer', imgId: 42 },
          quantity: 0,
        },
      ],
      excavatorEnhancers: [
        {
          socket: 2,
          item: { id: 'speed-enhancer', name: 'Speed Enhancer', imgId: 43 },
          quantity: 3,
        },
      ],
    },
  }),
}));

it('shows session equipment and socket quantities, and switches to Claims', () => {
  render(
    <MemoryRouter initialEntries={['/mining/open/running']}>
      <Routes>
        <Route path="/mining" element={<MiningPageContent />}>
          <Route path=":sessionId/running" element={null} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

  const session = screen.getByRole('tabpanel', { name: 'Session' });
  expect(within(session).getByText('150 clicks')).toBeTruthy();
  expect(within(session).getByText('Finder F-105 T2')).toBeTruthy();
  expect(within(session).getByText('Level 2 Amplifier')).toBeTruthy();
  const finderSockets = within(session).getByRole('list', { name: 'Finder' });
  const [socket, emptyFinderSocket] =
    within(finderSockets).getAllByRole('listitem');
  expect(within(socket).getByText('S1')).toBeTruthy();
  expect(
    within(socket).getByRole('img', { name: 'Depth Enhancer' }),
  ).toBeTruthy();
  expect(within(socket).getByText('0')).toBeTruthy();
  expect(within(emptyFinderSocket).getByText('S2')).toBeTruthy();
  expect(within(emptyFinderSocket).getByTitle('No enhancer')).toBeTruthy();
  expect(within(emptyFinderSocket).getByText('0')).toBeTruthy();

  const excavatorSockets = within(session).getByRole('list', {
    name: 'Excavators',
  });
  const slots = within(excavatorSockets).getAllByRole('listitem');
  expect(slots).toHaveLength(3);
  const excavationSocket = slots[1];
  expect(within(excavationSocket).getByText('S2')).toBeTruthy();
  expect(
    within(excavationSocket).getByRole('img', { name: 'Speed Enhancer' }),
  ).toBeTruthy();
  expect(within(excavationSocket).getByText('3')).toBeTruthy();
  expect(session.querySelectorAll('img[alt=""]')).toHaveLength(4);
  expect(session.textContent).toMatch(
    /150 clicks.*Finder F-105 T2.*S1.*0.*Level 2 Amplifier.*Excavator 1 T1.*Excavator 2 T3.*S2.*3/,
  );
  expect(within(session).queryByText('Finder', { exact: true })).toBeNull();
  expect(within(session).queryByText('Excavators', { exact: true })).toBeNull();

  fireEvent.keyDown(screen.getByRole('tab', { name: 'Session' }), {
    key: 'ArrowRight',
  });
  expect(screen.getByRole('tab', { name: 'Claims' })).toBe(
    document.activeElement,
  );
  expect(screen.getByRole('tabpanel', { name: 'Claims' })).toBeTruthy();
  expect(screen.queryByRole('tabpanel', { name: 'Session' })).toBeNull();
});
