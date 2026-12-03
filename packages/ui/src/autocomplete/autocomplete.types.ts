import type { FocusEventHandler, ReactNode } from 'react';

/** Option displayed and selectable by the generic autocomplete component. */
export type AutocompleteOption = {
  id: string;
  label: ReactNode;
  /** Plain-text value used for filtering when label is not a string. */
  searchText?: string;
  disabled?: boolean;
};

/** Props accepted by the generic UI autocomplete, designed to be RHF-wrappable later. */
export type AutocompleteProps = {
  options: AutocompleteOption[];
  /** Accessible label for the combobox input. */
  label: string;
  /** Optional accessible name when the visible label is rendered elsewhere. */
  ariaLabel?: string;
  placeholder?: string;
  /** Show the full option list when the input receives focus, even before typing. */
  showAllOnFocus?: boolean;
  /** Controlled selected option id. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (id: string | null) => void;
  onSelect?: (option: AutocompleteOption) => void;
  /** Controlled input text. */
  inputValue?: string;
  defaultInputValue?: string;
  onInputValueChange?: (value: string) => void;
  /** Clear the query input after a selection, useful for action pickers. */
  clearInputOnSelect?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  name?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  onFocus?: FocusEventHandler<HTMLInputElement>;
  'aria-describedby'?: string;
  className?: string;
  inputClassName?: string;
  contentClassName?: string;
  optionClassName?: string;
};
