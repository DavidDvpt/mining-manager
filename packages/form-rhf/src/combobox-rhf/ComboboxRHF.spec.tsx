import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { GenericForm } from '../generic-form';
import { ComboboxRHF } from './ComboboxRHF';

const schema = z.object({ zone: z.string().min(1) });

const options = [
  { value: 'z1', label: 'Zone One' },
  { value: 'z2', label: 'Zone Two' },
];

function TestForm({
  onSubmit,
}: {
  onSubmit: (values: z.infer<typeof schema>) => void;
}): import('react').JSX.Element {
  return (
    <GenericForm
      schema={schema}
      defaultValues={{ zone: '' }}
      onSubmit={onSubmit}
    >
      <ComboboxRHF name="zone" label="Zone" options={options} />
      <button type="submit">Submit</button>
    </GenericForm>
  );
}

describe('ComboboxRHF', () => {
  it('stores the canonical option value when an option is selected', async () => {
    const onSubmit = vi.fn();
    render(<TestForm onSubmit={onSubmit} />);

    const input = screen.getByRole('combobox', { name: 'Zone' });
    fireEvent.focus(input);
    fireEvent.click(screen.getByRole('option', { name: 'Zone Two' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ zone: 'z2' }, expect.anything());
    });
    expect((input as HTMLInputElement).value).toBe('Zone Two');
  });

  it('keeps free text as the stored value', async () => {
    const onSubmit = vi.fn();
    render(<TestForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByRole('combobox', { name: 'Zone' }), {
      target: { value: 'Custom Zone' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        { zone: 'Custom Zone' },
        expect.anything(),
      );
    });
  });
});
