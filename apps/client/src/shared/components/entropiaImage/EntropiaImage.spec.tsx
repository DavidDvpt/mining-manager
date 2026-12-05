import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { EntropiaImage } from './EntropiaImage';

it('loads the normal image source by default even at small display size', () => {
  render(<EntropiaImage imageId={42} alt="Item" size="small" />);
  expect(
    screen.getByRole('img', { name: 'Item' }).getAttribute('src'),
  ).toContain('/42?size=normal');
});

it('supports an explicit micro image source', () => {
  render(<EntropiaImage imageId={42} imageVariant="micro" alt="Item" />);
  expect(
    screen.getByRole('img', { name: 'Item' }).getAttribute('src'),
  ).toContain('/42?size=micro');
});
