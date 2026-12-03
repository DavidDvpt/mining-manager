import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { GenericForm } from './GenericForm';
import { InputRHF } from '../input-rhf';

const emailSchema = z.object({
  email: z.string().email('Enter a valid email'),
});

function EmailForm({
  onSubmit,
}: {
  onSubmit: (values: z.infer<typeof emailSchema>) => void;
}): import('react').JSX.Element {
  return (
    <GenericForm
      schema={emailSchema}
      defaultValues={{ email: '' }}
      onSubmit={onSubmit}
    >
      <InputRHF name="email" label="Email" />
      <button type="submit">Submit</button>
    </GenericForm>
  );
}

describe('GenericForm', () => {
  it('submits parsed schema output', async () => {
    const transformedSchema = z
      .object({ amount: z.string().min(1) })
      .transform(({ amount }) => ({ amount: Number(amount) }));
    const onSubmit = vi.fn();

    render(
      <GenericForm
        schema={transformedSchema}
        defaultValues={{ amount: '' }}
        onSubmit={onSubmit}
      >
        <InputRHF name="amount" label="Amount" />
        <button type="submit">Submit</button>
      </GenericForm>,
    );

    fireEvent.change(screen.getByLabelText('Amount'), {
      target: { value: '42' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ amount: 42 }, expect.anything());
    });
  });

  it('renders schema validation errors and blocks submission', async () => {
    const onSubmit = vi.fn();
    render(<EmailForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'not-an-email' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Enter a valid email',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
