import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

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

describe('Modal', () => {
  it('renders the title, description and children', () => {
    render(
      <Modal
        open
        onOpenChange={vi.fn()}
        title="Modal title"
        description="Modal description"
      >
        <p>Modal body</p>
      </Modal>,
    );

    expect(screen.getByText('Modal title')).toBeTruthy();
    expect(screen.getByText('Modal description')).toBeTruthy();
    expect(screen.getByText('Modal body')).toBeTruthy();
  });

  it('closes through the close control and forwards a custom label', () => {
    const onOpenChange = vi.fn();
    render(
      <Modal open onOpenChange={onOpenChange} closeLabel="Fermer">
        <p>Modal body</p>
      </Modal>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('blocks Escape dismissal when noClose is set', () => {
    const onOpenChange = vi.fn();
    render(
      <Modal open onOpenChange={onOpenChange} title="Modal title" noClose>
        <p>Modal body</p>
      </Modal>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('still allows the close control to request dismissal when noClose is set', () => {
    const onOpenChange = vi.fn();
    render(
      <Modal open onOpenChange={onOpenChange} title="Modal title" noClose>
        <p>Modal body</p>
      </Modal>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
