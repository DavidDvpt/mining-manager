import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '../tooltip';
import { IconCell } from './IconCell';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = (): void => undefined;
    unobserve = (): void => undefined;
    disconnect = (): void => undefined;
  },
);

describe('IconCell', () => {
  it('renders an accessible icon-only button', () => {
    render(<IconCell icon={<span>icon</span>} label="Sell" />);

    expect(screen.getByRole('button', { name: 'Sell' })).toBeTruthy();
  });

  it('forwards the disabled state', () => {
    render(<IconCell icon={<span>icon</span>} label="Sell" disabled />);

    expect(
      (screen.getByRole('button', { name: 'Sell' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it('keeps the button mounted but hidden when not visible', () => {
    render(<IconCell icon={<span>icon</span>} label="Sell" visible={false} />);

    const button = document.querySelector('button[aria-label="Sell"]');
    expect(button?.getAttribute('aria-hidden')).toBe('true');
    expect(button?.getAttribute('tabindex')).toBe('-1');
  });

  it('calls onClick without bubbling to the parent', () => {
    const onClick = vi.fn();
    const onParentClick = vi.fn();

    render(
      <div onClick={onParentClick}>
        <IconCell icon={<span>icon</span>} label="Sell" onClick={onClick} />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sell' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onParentClick).not.toHaveBeenCalled();
  });

  it('does not call onClick when hidden', () => {
    const onClick = vi.fn();

    render(
      <IconCell
        icon={<span>icon</span>}
        label="Sell"
        visible={false}
        onClick={onClick}
      />,
    );

    fireEvent.click(
      document.querySelector('button[aria-label="Sell"]') as HTMLButtonElement,
    );

    expect(onClick).not.toHaveBeenCalled();
  });

  it('shows the tooltip content on focus', async () => {
    render(
      <TooltipProvider delayDuration={0}>
        <IconCell
          icon={<span>icon</span>}
          label="Sell"
          tooltip="Sell this item"
        />
      </TooltipProvider>,
    );

    fireEvent.focus(screen.getByRole('button', { name: 'Sell' }));

    expect(await screen.findByRole('tooltip')).toBeTruthy();
  });
});
