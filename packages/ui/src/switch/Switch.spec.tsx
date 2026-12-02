import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  it('renders as an accessible switch and merges caller classes', () => {
    render(
      <Switch aria-label="Owned only" className="custom-switch" defaultChecked />,
    );

    const control = screen.getByRole('switch', { name: 'Owned only' });
    expect(control.className).toContain('custom-switch');
    expect(control.getAttribute('data-state')).toBe('checked');
  });

  it('notifies changes when toggled', () => {
    const onCheckedChange = vi.fn();
    render(
      <Switch aria-label="Owned only" onCheckedChange={onCheckedChange} />,
    );

    fireEvent.click(screen.getByRole('switch', { name: 'Owned only' }));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('respects the disabled state', () => {
    render(<Switch aria-label="Owned only" disabled />);

    const control = screen.getByRole('switch', { name: 'Owned only' });
    expect(control).toHaveProperty('disabled', true);
  });
});
