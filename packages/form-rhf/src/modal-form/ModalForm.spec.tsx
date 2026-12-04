import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { InputRHF } from '../input-rhf';
import { ModalForm } from './ModalForm';

/** Supply the browser resize API required by Radix content in jsdom. */
class TestResizeObserver {
  /** Accept observation requests without performing browser layout in jsdom. */
  observe(): void {
    /* jsdom has no layout. */
  }
  /** Stop observing a modal without retaining layout resources. */
  unobserve(): void {
    /* jsdom has no layout. */
  }
  /** Release the no-op observation when the modal unmounts. */
  disconnect(): void {
    /* No resources are retained. */
  }
}
vi.stubGlobal('ResizeObserver', TestResizeObserver);

afterEach(cleanup);

const amountSchema = z
  .object({ amount: z.string().min(1, 'Amount is required') })
  .transform(({ amount }) => ({ amount: Number(amount) }));

describe('ModalForm', () => {
  it('renders the modal, form fields and default action row', () => {
    render(
      <ModalForm
        open
        onOpenChange={vi.fn()}
        title="Edit amount"
        schema={amountSchema}
        defaultValues={{ amount: '' }}
        onSubmit={vi.fn()}
        submitLabel="Save"
        cancelLabel="Cancel"
      >
        <InputRHF name="amount" label="Amount" />
      </ModalForm>,
    );

    expect(screen.getByText('Edit amount')).toBeTruthy();
    expect(screen.getByLabelText('Amount')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('submits parsed schema output', async () => {
    const onSubmit = vi.fn();
    render(
      <ModalForm
        open
        onOpenChange={vi.fn()}
        title="Edit amount"
        schema={amountSchema}
        defaultValues={{ amount: '' }}
        onSubmit={onSubmit}
        submitLabel="Save"
      >
        <InputRHF name="amount" label="Amount" />
      </ModalForm>,
    );

    fireEvent.change(screen.getByLabelText('Amount'), {
      target: { value: '42' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toEqual({ amount: 42 });
  });

  it('falls back to closing the modal when cancelling', () => {
    const onOpenChange = vi.fn();
    render(
      <ModalForm
        open
        onOpenChange={onOpenChange}
        schema={amountSchema}
        defaultValues={{ amount: '' }}
        onSubmit={vi.fn()}
        submitLabel="Save"
        cancelLabel="Cancel"
      >
        <InputRHF name="amount" label="Amount" />
      </ModalForm>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls a custom cancel handler instead of closing', () => {
    const onCancel = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ModalForm
        open
        onOpenChange={onOpenChange}
        schema={amountSchema}
        defaultValues={{ amount: '' }}
        onSubmit={vi.fn()}
        submitLabel="Save"
        cancelLabel="Cancel"
        onCancel={onCancel}
      >
        <InputRHF name="amount" label="Amount" />
      </ModalForm>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('hides the default action row when actions is null', () => {
    render(
      <ModalForm
        open
        onOpenChange={vi.fn()}
        schema={amountSchema}
        defaultValues={{ amount: '' }}
        onSubmit={vi.fn()}
        submitLabel="Save"
        cancelLabel="Cancel"
        actions={null}
      >
        <InputRHF name="amount" label="Amount" />
      </ModalForm>,
    );

    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('disables default actions and blocks dismissal while pending', () => {
    const onOpenChange = vi.fn();
    render(
      <ModalForm
        open
        onOpenChange={onOpenChange}
        title="Edit amount"
        schema={amountSchema}
        defaultValues={{ amount: '' }}
        onSubmit={vi.fn()}
        submitLabel="Save"
        cancelLabel="Cancel"
        pending
      >
        <InputRHF name="amount" label="Amount" />
      </ModalForm>,
    );

    expect(
      (screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('renders custom actions inside the form', () => {
    render(
      <ModalForm
        open
        onOpenChange={vi.fn()}
        schema={amountSchema}
        defaultValues={{ amount: '' }}
        onSubmit={vi.fn()}
        submitLabel="Save"
        actions={<button type="submit">Custom save</button>}
      >
        <InputRHF name="amount" label="Amount" />
      </ModalForm>,
    );

    const custom = screen.getByRole('button', { name: 'Custom save' });
    expect(custom.closest('form')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
