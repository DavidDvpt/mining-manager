import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Label } from './Label';

describe('Label', () => {
  it('links the central text to the control without wrapping the slots', () => {
    render(
      <Label htmlFor="email" end={<a href="/help">Help</a>}>
        Email
      </Label>,
    );

    const label = screen.getByText('Email').closest('label');
    expect(label?.getAttribute('for')).toBe('email');
    expect(label?.contains(screen.getByText('Help'))).toBe(false);
  });

  it('renders the start, end, top, and bottom slots', () => {
    render(
      <Label
        htmlFor="email"
        start={<span>start</span>}
        end={<span>end</span>}
        top="top"
        bottom="bottom"
      >
        Email
      </Label>,
    );

    expect(screen.getByText('start')).toBeTruthy();
    expect(screen.getByText('end')).toBeTruthy();
    expect(screen.getByText('top')).toBeTruthy();
    expect(screen.getByText('bottom')).toBeTruthy();
  });

  it('renders the required marker as decorative content', () => {
    const { container } = render(
      <Label htmlFor="email" required>
        Email
      </Label>,
    );

    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe(
      '*',
    );
  });
});
