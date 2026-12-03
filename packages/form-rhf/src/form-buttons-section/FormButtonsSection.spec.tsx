import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FormButtonsSection } from './FormButtonsSection';

describe('FormButtonsSection', () => {
  it('renders caller-provided labels and notifies cancellation', () => {
    const onCancel = vi.fn();
    render(
      <form>
        <FormButtonsSection
          onCancel={onCancel}
          cancelLabel="Cancel"
          submitLabel="Save"
        />
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('button', { name: 'Save' })).toBeDefined();
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('submits the surrounding form through the submit button', () => {
    const onSubmit = vi.fn(
      (event: import('react').FormEvent<HTMLFormElement>): void =>
        event.preventDefault(),
    );
    render(
      <form onSubmit={onSubmit}>
        <FormButtonsSection
          cancelVisible={false}
          fullWidth
          submitLabel="Send"
        />
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(onSubmit).toHaveBeenCalledOnce();
  });
});
