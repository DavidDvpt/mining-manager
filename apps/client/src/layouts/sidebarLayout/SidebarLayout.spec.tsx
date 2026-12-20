import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { SidebarLayout } from './SidebarLayout';
import styles from './sidebar-layout.module.scss';

vi.mock('@/modules/runningTransactions', () => ({
  useRunningTransactions: () => ({ openRunningTransactions: vi.fn() }),
}));

it('selects only the enabled entry matching the current route', () => {
  render(<MemoryRouter initialEntries={['/mining/list']}><SidebarLayout buttons={[
    { id: 'current', label: 'Current', linkTo: '/mining/list', disabled: true, onClick: () => undefined },
    { id: 'list', label: 'List', linkTo: '/mining/list' },
    { id: 'create', label: 'Create', linkTo: '/mining/create' },
  ]} /></MemoryRouter>);

  expect(screen.getByRole('link', { name: 'List' }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'List' }).classList.contains(styles.active)).toBe(true);
  expect(screen.getByRole('button', { name: 'Current' }).getAttribute('aria-current')).toBeNull();
  expect(screen.getByRole('button', { name: 'Current' }).classList.contains(styles.active)).toBe(false);
  expect(screen.getByRole('link', { name: 'Create' }).classList.contains(styles.active)).toBe(false);
});

it('does not mark a parent link as current on a nested route', () => {
  render(<MemoryRouter initialEntries={['/items/materials/ore']}><SidebarLayout buttons={[
    { id: 'materials', label: 'Materials', linkTo: '/items/materials' },
  ]} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'Materials' }).getAttribute('aria-current')).toBeNull();
});
