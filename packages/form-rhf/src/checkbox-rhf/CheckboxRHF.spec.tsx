import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { GenericForm } from '../generic-form';
import { CheckboxRHF } from './CheckboxRHF';

/** Supply browser resize observation for Radix controls in JSDOM. */
class TestResizeObserver {
  /** JSDOM has no layout to observe. */
  observe(): void {
    /* JSDOM does not calculate layout. */
  }
  /** Release a synthetic observation. */
  unobserve(): void {
    /* JSDOM does not calculate layout. */
  }
  /** Release all synthetic observations. */
  disconnect(): void {
    /* No synthetic observer to disconnect. */
  }
}
vi.stubGlobal('ResizeObserver', TestResizeObserver);

const schema = z.object({
  accepted: z.boolean(),
  tags: z.array(z.string()),
});

function CheckboxForm({
  onSubmit,
}: {
  onSubmit: (values: z.infer<typeof schema>) => void;
}): import('react').JSX.Element {
  return (
    <GenericForm
      schema={schema}
      defaultValues={{ accepted: false, tags: [] }}
      onSubmit={onSubmit}
    >
      <CheckboxRHF name="accepted" label="Accepted" />
      <CheckboxRHF name="tags" checkedValue="a" label="Tag A" />
      <CheckboxRHF name="tags" checkedValue="b" label="Tag B" />
      <button type="submit">Submit</button>
    </GenericForm>
  );
}

describe('CheckboxRHF', () => {
  it('stores a boolean for a simple field', async () => {
    const onSubmit = vi.fn();
    render(<CheckboxForm onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Accepted' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        { accepted: true, tags: [] },
        expect.anything(),
      );
    });
  });

  it('appends and removes values for an array field', async () => {
    const onSubmit = vi.fn();
    render(<CheckboxForm onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Tag A' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tag B' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tag A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        { accepted: false, tags: ['b'] },
        expect.anything(),
      );
    });
  });
});
