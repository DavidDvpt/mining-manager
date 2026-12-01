import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PasswordInput } from './PasswordInput';

describe('PasswordInput', () => {
  it('toggles the input type and updates the accessible labels', () => {
    render(
      <PasswordInput
        aria-label="Password"
        showPasswordLabel="Show password"
        hidePasswordLabel="Hide password"
      />,
    );

    const input = screen.getByLabelText('Password');
    expect(input.getAttribute('type')).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.getAttribute('type')).toBe('text');
    expect(
      screen.getByRole('button', { name: 'Hide password' }).getAttribute(
        'aria-pressed',
      ),
    ).toBe('true');
  });

  it('supports a controlled visibility state', () => {
    const onVisibleChange = vi.fn();
    const { rerender } = render(
      <PasswordInput
        aria-label="Password"
        showPasswordLabel="Show password"
        hidePasswordLabel="Hide password"
        visible={false}
        onVisibleChange={onVisibleChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(onVisibleChange).toHaveBeenCalledWith(true);
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe(
      'password',
    );

    rerender(
      <PasswordInput
        aria-label="Password"
        showPasswordLabel="Show password"
        hidePasswordLabel="Hide password"
        visible
        onVisibleChange={onVisibleChange}
      />,
    );
    expect(screen.getByLabelText('Password').getAttribute('type')).toBe('text');
  });
});
