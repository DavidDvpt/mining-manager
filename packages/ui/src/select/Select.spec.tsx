import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './Select';

/** Render a minimal themed select with controlled open state for portal content. */
function renderSelect(): void {
  render(
    <Select defaultOpen>
      <SelectTrigger aria-label="Language">
        <SelectValue placeholder="Pick one" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="fr">French</SelectItem>
        <SelectItem value="en" rich>
          <span>English</span>
        </SelectItem>
      </SelectContent>
    </Select>,
  );
}

describe('Select', () => {
  it('renders the trigger with merged classes and a placeholder', () => {
    render(
      <Select>
        <SelectTrigger aria-label="Language" className="custom-trigger">
          <SelectValue placeholder="Pick one" />
        </SelectTrigger>
      </Select>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Language' });
    expect(trigger.className).toContain('custom-trigger');
    expect(trigger.textContent).toContain('Pick one');
  });

  it('renders option content and wraps rich items in a layout container', () => {
    renderSelect();

    expect(screen.getByRole('option', { name: 'French' })).toBeTruthy();
    const richOption = screen.getByRole('option', { name: 'English' });
    expect(richOption.querySelector('div')?.textContent).toBe('English');
  });
});
