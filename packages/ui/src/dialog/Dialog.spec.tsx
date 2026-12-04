import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './Dialog';

/** Supply the browser resize API required by Radix content in jsdom. */
class TestResizeObserver {
  /** Accept observation requests without performing browser layout in jsdom. */
  observe(): void {
    /* jsdom has no layout. */
  }
  /** Stop observing a dialog without retaining layout resources. */
  unobserve(): void {
    /* jsdom has no layout. */
  }
  /** Release the no-op observation when the dialog unmounts. */
  disconnect(): void {
    /* No resources are retained. */
  }
}
vi.stubGlobal('ResizeObserver', TestResizeObserver);

afterEach(cleanup);

describe('Dialog', () => {
  it('renders title, description and merged content classes', () => {
    render(
      <Dialog open>
        <DialogContent className="custom-dialog">
          <DialogTitle>Dialog title</DialogTitle>
          <DialogDescription>Dialog description</DialogDescription>
          <p>Dialog body</p>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole('dialog').className).toContain('custom-dialog');
    expect(screen.getByText('Dialog title')).toBeTruthy();
    expect(screen.getByText('Dialog description')).toBeTruthy();
    expect(screen.getByText('Dialog body')).toBeTruthy();
  });

  it('exposes an accessible close control with a custom label', () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent closeLabel="Fermer">
          <p>Dialog body</p>
        </DialogContent>
      </Dialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
