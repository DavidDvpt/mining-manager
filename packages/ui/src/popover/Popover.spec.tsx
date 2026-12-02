import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Popover, PopoverAnchor, PopoverContent, PopoverPortal } from './Popover';

describe('Popover', () => {
  it('renders themed content with merged class names when open', () => {
    render(
      <Popover open>
        <PopoverAnchor>
          <button type="button">Anchor</button>
        </PopoverAnchor>
        <PopoverPortal>
          <PopoverContent className="custom-popover">Popover body</PopoverContent>
        </PopoverPortal>
      </Popover>,
    );

    const content = screen.getByText('Popover body');
    expect(content.className).toContain('custom-popover');
  });
});
