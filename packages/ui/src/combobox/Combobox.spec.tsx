import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Combobox } from './Combobox';

const options = [
  { value: 'z1', label: 'Zone One' },
  { value: 'z2', label: 'Zone Two' },
];

function ControlledCombobox({
  onValueChange,
}: {
  onValueChange?: (value: string) => void;
}): import('react').JSX.Element {
  const [value, setValue] = useState('');
  return (
    <Combobox
      label="Zone"
      options={options}
      value={value}
      onValueChange={(nextValue): void => {
        setValue(nextValue);
        onValueChange?.(nextValue);
      }}
    />
  );
}

describe('Combobox', () => {
  it('shows all options on focus and stores the selected value', () => {
    const onValueChange = vi.fn();
    render(<ControlledCombobox onValueChange={onValueChange} />);

    const input = screen.getByRole('combobox', { name: 'Zone' });
    fireEvent.focus(input);
    fireEvent.click(screen.getByRole('option', { name: 'Zone Two' }));

    expect(onValueChange).toHaveBeenLastCalledWith('z2');
    expect((input as HTMLInputElement).value).toBe('Zone Two');
  });

  it('keeps free text as the value', () => {
    const onValueChange = vi.fn();
    render(<ControlledCombobox onValueChange={onValueChange} />);

    fireEvent.change(screen.getByRole('combobox', { name: 'Zone' }), {
      target: { value: 'Custom Zone' },
    });

    expect(onValueChange).toHaveBeenLastCalledWith('Custom Zone');
  });

  it('displays the label of the controlled value', () => {
    render(<Combobox label="Zone" options={options} value="z2" />);

    expect(
      (screen.getByRole('combobox', { name: 'Zone' }) as HTMLInputElement)
        .value,
    ).toBe('Zone Two');
  });

  it('resolves the label once the matching options load', () => {
    const { rerender } = render(
      <Combobox label="Zone" options={[]} value="z2" />,
    );
    const input = screen.getByRole('combobox', {
      name: 'Zone',
    }) as HTMLInputElement;
    expect(input.value).toBe('z2');

    rerender(<Combobox label="Zone" options={options} value="z2" />);

    expect(input.value).toBe('Zone Two');
  });
});
