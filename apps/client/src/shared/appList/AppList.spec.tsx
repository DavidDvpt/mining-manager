import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AppList } from './AppList';

it('renders explicit header and footer columns separately from default body columns', () => {
  render(<AppList rows={[{ id: 'one', value: 'Body' }]} columns={[
    { key: 'header', label: 'Heading', section: 'header', render: () => 'unused' },
    { key: 'body', label: 'Default heading', render: row => row.value },
    { key: 'footer', label: '', section: 'footer', render: () => 'unused', renderSection: rows => `Total ${rows.length}` },
  ]} />);
  const rows = screen.getAllByRole('row');
  expect(within(rows[0]).getByText('Heading')).toBeTruthy();
  expect(within(rows[1]).getByText('Body')).toBeTruthy();
  expect(within(rows[2]).getByText('Total 1')).toBeTruthy();
  expect(screen.queryByText('Default heading')).toBeNull();
});
