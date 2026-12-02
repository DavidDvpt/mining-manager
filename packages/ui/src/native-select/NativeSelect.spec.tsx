import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { NativeSelect } from './NativeSelect';

describe('NativeSelect', () => {
  it('renders options, merges className, and forwards refs', () => {
    const ref = createRef<HTMLSelectElement>();
    render(
      <NativeSelect
        ref={ref}
        aria-label="Type"
        className="custom-select"
        defaultValue="A"
      >
        <option value="A">A</option>
        <option value="B">B</option>
      </NativeSelect>,
    );

    const select = screen.getByRole('combobox', { name: 'Type' });
    expect(select.className).toContain('custom-select');
    expect(screen.getByRole('option', { name: 'A' })).toBeTruthy();
    expect(ref.current).toBe(select);
  });

  it('marks invalid state with data attribute', () => {
    render(
      <NativeSelect aria-label="Type" invalid>
        <option value="A">A</option>
      </NativeSelect>,
    );

    expect(
      screen.getByRole('combobox', { name: 'Type' }).getAttribute(
        'data-invalid',
      ),
    ).toBe('true');
  });
});
