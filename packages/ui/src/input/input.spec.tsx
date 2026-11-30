import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Input } from './input';

/** Render a controlled input that rerenders after every edit. */
function ControlledInput(): import('react').JSX.Element {
  const [value, setValue] = useState('');
  return (
    <Input
      aria-label="Value"
      value={value}
      onChange={(event): void => setValue(event.target.value)}
    />
  );
}

describe('Input', () => {
  it('keeps the caret after a rerender while typing', () => {
    render(<ControlledInput />);
    const input = screen.getByRole('textbox', {
      name: 'Value',
    }) as HTMLInputElement;
    input.focus();
    fireEvent.change(input, { target: { value: 'a' } });
    expect(input.selectionStart).toBe(1);
    expect(input.selectionEnd).toBe(1);
    fireEvent.change(input, { target: { value: 'ab' } });
    expect(input.value).toBe('ab');
  });
});
