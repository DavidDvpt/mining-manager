import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('renders a native button and forwards clicks', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('delegates its rendering to the child when asChild is set', () => {
    render(
      <Button asChild>
        <a href="/items">Items</a>
      </Button>,
    );

    expect(screen.getByRole('link', { name: 'Items' }).getAttribute('href')).toBe(
      '/items',
    );
  });

  it('renders a decorative icon on the requested side', () => {
    const { container } = render(
      <Button icon={<span>icon</span>} iconPosition="end">
        Save
      </Button>,
    );

    const icon = container.querySelector('[data-position="end"]');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(icon?.textContent).toBe('icon');
  });
});
