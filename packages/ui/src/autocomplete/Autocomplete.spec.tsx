import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Autocomplete } from './Autocomplete';

const options = [
  { id: '1', label: 'Alpha' },
  { id: '2', label: 'Beta' },
];

function ControlledAutocomplete({
  onSelect,
}: {
  onSelect?: (id: string) => void;
}): import('react').JSX.Element {
  const [inputValue, setInputValue] = useState('');
  return (
    <Autocomplete
      label="Resource"
      options={options}
      inputValue={inputValue}
      onInputValueChange={setInputValue}
      clearInputOnSelect
      onSelect={(option): void => onSelect?.(option.id)}
    />
  );
}

describe('Autocomplete', () => {
  it('filters options and selects with click, returning the selected id', () => {
    const onSelect = vi.fn();
    render(<ControlledAutocomplete onSelect={onSelect} />);

    const input = screen.getByRole('combobox', { name: 'Resource' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Be' } });
    fireEvent.click(screen.getByRole('option', { name: 'Beta' }));

    expect(onSelect).toHaveBeenCalledWith('2');
    expect((input as HTMLInputElement).value).toBe('');
  });

  it('supports keyboard selection', () => {
    const onSelect = vi.fn();
    render(<ControlledAutocomplete onSelect={onSelect} />);

    const input = screen.getByRole('combobox', { name: 'Resource' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Al' } });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSelect).toHaveBeenCalledWith('1');
  });
});
