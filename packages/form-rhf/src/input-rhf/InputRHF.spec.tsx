import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { GenericForm } from '../generic-form';
import { InputRHF } from './InputRHF';

const schema = z.object({ clicks: z.number().min(1) });

function NumberForm({
  onSubmit,
}: {
  onSubmit: (values: z.infer<typeof schema>) => void;
}): import('react').JSX.Element {
  return (
    <GenericForm
      schema={schema}
      defaultValues={{ clicks: 1 }}
      onSubmit={onSubmit}
    >
      <InputRHF name="clicks" label="Clicks" type="number" />
      <button type="submit">Submit</button>
    </GenericForm>
  );
}

describe('InputRHF', () => {
  it('parses number inputs before storing them in the form', async () => {
    const onSubmit = vi.fn();
    render(<NumberForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Clicks'), {
      target: { value: '42' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ clicks: 42 }, expect.anything());
    });
  });

  it('exposes the shared validation error on the field', async () => {
    const onSubmit = vi.fn();
    render(<NumberForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Clicks'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByLabelText('Clicks').getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
