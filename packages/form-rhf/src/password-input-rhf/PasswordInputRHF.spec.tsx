import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { GenericForm } from '../generic-form';
import { PasswordInputRHF } from './PasswordInputRHF';

const schema = z.object({ password: z.string().min(1) });

function PasswordForm({
  onSubmit,
}: {
  onSubmit: (values: z.infer<typeof schema>) => void;
}): import('react').JSX.Element {
  return (
    <GenericForm
      schema={schema}
      defaultValues={{ password: '' }}
      onSubmit={onSubmit}
    >
      <PasswordInputRHF
        name="password"
        label="Password"
        showPasswordLabel="Show password"
        hidePasswordLabel="Hide password"
      />
      <button type="submit">Submit</button>
    </GenericForm>
  );
}

describe('PasswordInputRHF', () => {
  it('toggles visibility with caller-provided labels and stores the value', async () => {
    const onSubmit = vi.fn();
    render(<PasswordForm onSubmit={onSubmit} />);

    const input = screen.getByLabelText('Password') as HTMLInputElement;
    expect(input.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy();

    fireEvent.change(input, { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        { password: 'secret' },
        expect.anything(),
      );
    });
  });
});
