import type { FocusEventHandler } from 'react';

/** Option selectable in the generic combobox. */
export type ComboboxOption = {
  value: string;
  label: string;
};

/**
 * Props accepted by the generic UI combobox. The component is UI-only and
 * exposes a controllable value so an RHF wrapper can bind it later.
 */
export type ComboboxProps = {
  options: ComboboxOption[];
  /** Accessible label for the combobox input. */
  label: string;
  /** Optional accessible name when the visible label is rendered elsewhere. */
  ariaLabel?: string;
  placeholder?: string;
  /** Show the full option list when the input receives focus. Defaults to true. */
  showAllOnFocus?: boolean;
  /** Controlled canonical value. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  'aria-describedby'?: string;
  className?: string;
  inputClassName?: string;
  contentClassName?: string;
  optionClassName?: string;
};
