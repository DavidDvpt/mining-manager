import { useEffect, useRef, useState } from 'react';
import { Autocomplete } from '../autocomplete/Autocomplete';
import type { AutocompleteOption } from '../autocomplete/autocomplete.types';
import type { ComboboxOption, ComboboxProps } from './combobox.types';

/** Resolve the visible text for an option. */
function getOptionLabel(option: ComboboxOption): string {
  return option.label;
}

/**
 * Render a free-text combobox with suggestions, built on top of the UI
 * Autocomplete/Popover. The canonical value is the matching option value,
 * while text that does not match any option is preserved as typed.
 *
 * @returns The combobox input and its suggestion popover.
 */
export function Combobox({
  options,
  label,
  ariaLabel,
  placeholder,
  showAllOnFocus = true,
  value,
  defaultValue = '',
  onValueChange,
  ...props
}: ComboboxProps): import('react').JSX.Element {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const currentValue = value !== undefined ? value : uncontrolledValue;
  const selectedOption =
    options.find((option): boolean => option.value === currentValue) ?? null;

  const [query, setQuery] = useState(
    selectedOption ? getOptionLabel(selectedOption) : currentValue,
  );
  const previousValue = useRef(currentValue);

  // Keep the visible text in sync with an externally changed value, and resolve
  // the label once the matching options have loaded.
  useEffect((): void => {
    const valueChanged = previousValue.current !== currentValue;
    previousValue.current = currentValue;
    const option = options.find(
      (candidate): boolean => candidate.value === currentValue,
    );

    if (option) {
      setQuery(getOptionLabel(option));
      return;
    }
    if (valueChanged) {
      setQuery(currentValue);
    }
  }, [currentValue, options]);

  /** Update the canonical value through controlled or uncontrolled mode. */
  const setValue = (nextValue: string): void => {
    if (value === undefined) setUncontrolledValue(nextValue);
    onValueChange?.(nextValue);
  };

  /** Store the matching option value, or keep free text as the value. */
  const handleInputValueChange = (text: string): void => {
    setQuery(text);
    const matchingOption = options.find(
      (option): boolean => option.label === text,
    );
    setValue(matchingOption ? matchingOption.value : text);
  };

  /** Select an option and display its label. */
  const handleSelect = (option: AutocompleteOption): void => {
    const labelText =
      option.searchText ??
      (typeof option.label === 'string' ? option.label : '');
    setQuery(labelText);
    setValue(option.id);
  };

  const autocompleteOptions: AutocompleteOption[] = options.map((option) => ({
    id: option.value,
    label: option.label,
    searchText: option.label,
  }));

  return (
    <Autocomplete
      {...props}
      label={label}
      ariaLabel={ariaLabel ?? label}
      placeholder={placeholder}
      showAllOnFocus={showAllOnFocus}
      options={autocompleteOptions}
      value={selectedOption ? currentValue : null}
      inputValue={query}
      onInputValueChange={handleInputValueChange}
      onSelect={handleSelect}
    />
  );
}
