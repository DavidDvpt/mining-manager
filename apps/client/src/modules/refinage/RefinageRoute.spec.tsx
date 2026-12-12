import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RefinageRoute } from './RefinageRoute';

const errors = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: errors } }));
vi.mock('@/i18n/useTranslations', () => ({
  useTranslations: () => ({ t: (key: string) => key }),
}));
vi.mock('./RefinageModal', () => ({
  RefinageModal: ({ source }: { source: { scope: string } }) => (
    <div data-testid="modal">{source.scope}</div>
  ),
}));

function Location() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderRoute(path: string, state: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
      <Location />
      <Routes>
        <Route path="/items/:id/refinage" element={<RefinageRoute />} />
        <Route path="/mining/:sessionId/current/:id/refinage" element={<RefinageRoute />} />
        <Route path="*" element={null} />
      </Routes>
    </MemoryRouter>,
  );
}

const itemRow = { id: 'ore', kind: 'material' };
const sessionLine = { id: 'line', itemId: 'ore', sessionId: 'session', type: 'PRODUCED' };

afterEach(() => {
  cleanup();
  errors.mockClear();
});

describe('RefinageRoute', () => {
  it.each([
    ['/items/ore/refinage', { scope: 'stock', itemRow }, 'stock'],
    ['/mining/session/current/ore/refinage', { scope: 'mining', sessionLine }, 'mining'],
  ])('opens %s with its matching source', (path, state, scope) => {
    renderRoute(path as string, state);
    expect(screen.getByTestId('modal').textContent).toBe(scope);
    expect(errors).not.toHaveBeenCalled();
  });

  it.each([
    ['/items/ore/refinage', null, '/items'],
    ['/items/ore/refinage', { itemRow }, '/items'],
    ['/items/ore/refinage', { scope: 'stock' }, '/items'],
    ['/items/ore/refinage', { scope: 'stock', itemRow, sessionLine }, '/items'],
    ['/items/ore/refinage', { scope: 'stock', itemRow: { ...itemRow, id: 'other' } }, '/items'],
    ['/mining/session/current/ore/refinage', { scope: 'mining' }, '/mining/session/current'],
    ['/mining/session/current/ore/refinage', { scope: 'mining', sessionLine, itemRow }, '/mining/session/current'],
    ['/mining/session/current/ore/refinage', { scope: 'mining', sessionLine: { ...sessionLine, type: 'CONSUMED' } }, '/mining/session/current'],
    ['/mining/session/current/ore/refinage', { scope: 'mining', sessionLine: { ...sessionLine, sessionId: 'other' } }, '/mining/session/current'],
    ['/mining/session/current/ore/refinage', { scope: 'mining', sessionLine: { ...sessionLine, itemId: 'other' } }, '/mining/session/current'],
  ])('rejects invalid context for %s', async (path, state, expected) => {
    renderRoute(path as string, state);
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(expected));
    expect(screen.queryByTestId('modal')).toBeNull();
    expect(errors).toHaveBeenCalled();
  });
});
