import { clsx } from 'clsx';
import { useId, useMemo, useState } from 'react';
import { Input } from '../input/Input';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverPortal,
} from '../popover/Popover';
import styles from './autocomplete.module.scss';
import type {
  AutocompleteOption,
  AutocompleteProps,
} from './autocomplete.types';

/** Resolve the searchable text for an option. */
function getOptionSearchText(option: AutocompleteOption): string {
  return (
    option.searchText ?? (typeof option.label === 'string' ? option.label : '')
  );
}

/**
 * Render a generic combobox-style autocomplete backed by the UI Popover/Input.
 * The component is UI-only: it exposes controllable value/input APIs so an RHF
 * wrapper can bind it later without changing the component internals.
 *
 * @returns The autocomplete combobox.
 */
export function Autocomplete({
  options,
  label,
  ariaLabel,
  placeholder,
  showAllOnFocus = false,
  value,
  defaultValue = null,
  onValueChange,
  onSelect,
  inputValue,
  defaultInputValue = '',
  onInputValueChange,
  clearInputOnSelect = false,
  open,
  defaultOpen = false,
  onOpenChange,
  name,
  id,
  disabled,
  invalid,
  required,
  onBlur,
  onFocus,
  'aria-describedby': ariaDescribedBy,
  className,
  inputClassName,
  contentClassName,
  optionClassName,
}: AutocompleteProps): import('react').JSX.Element {
  const generatedId = useId();
  const listId = id ?? generatedId;

  const [uncontrolledValue, setUncontrolledValue] = useState<string | null>(
    defaultValue,
  );
  const selectedValue = value !== undefined ? value : uncontrolledValue;

  const [uncontrolledInputValue, setUncontrolledInputValue] =
    useState(defaultInputValue);
  const query = inputValue !== undefined ? inputValue : uncontrolledInputValue;

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = open !== undefined ? open : uncontrolledOpen;

  const [active, setActive] = useState(0);

  const selectedOption = useMemo(
    () => options.find((option) => option.id === selectedValue) ?? null,
    [options, selectedValue],
  );

  const results = useMemo(() => {
    const normalizedQuery = query.toLowerCase();
    return options.filter((option) =>
      getOptionSearchText(option).toLowerCase().includes(normalizedQuery),
    );
  }, [options, query]);

  const expanded = isOpen && (showAllOnFocus || query.length > 0);

  /** Update open state through controlled or uncontrolled mode. */
  const setOpen = (nextOpen: boolean): void => {
    if (open === undefined) setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  /** Update input text through controlled or uncontrolled mode. */
  const setQuery = (nextQuery: string): void => {
    if (inputValue === undefined) setUncontrolledInputValue(nextQuery);
    onInputValueChange?.(nextQuery);
  };

  /** Update selected id through controlled or uncontrolled mode. */
  const setSelectedValue = (nextValue: string | null): void => {
    if (value === undefined) setUncontrolledValue(nextValue);
    onValueChange?.(nextValue);
  };

  /** Select an option, emit callbacks, and update input/open state. */
  const selectOption = (option: AutocompleteOption): void => {
    if (option.disabled) return;
    setSelectedValue(option.id);
    onSelect?.(option);
    setOpen(false);
    setActive(0);
    if (clearInputOnSelect) {
      setQuery('');
      return;
    }
    setQuery(getOptionSearchText(option));
  };

  return (
    <Popover open={expanded} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <Input
          id={listId}
          name={name}
          aria-label={ariaLabel ?? label}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={`${listId}-listbox`}
          aria-activedescendant={
            expanded && results[active]
              ? `${listId}-option-${active}`
              : undefined
          }
          aria-describedby={ariaDescribedBy}
          autoComplete="off"
          disabled={disabled}
          invalid={invalid}
          aria-invalid={invalid || undefined}
          required={required}
          value={query}
          className={clsx(className, inputClassName)}
          onBlur={onBlur}
          onFocus={(event): void => {
            onFocus?.(event);
            setOpen(true);
          }}
          onChange={(event): void => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
            if (!clearInputOnSelect && selectedOption) setSelectedValue(null);
          }}
          onKeyDown={(event): void => {
            if (event.key === 'Escape') setOpen(false);
            if (event.key === 'ArrowDown' && results.length) {
              event.preventDefault();
              setOpen(true);
              setActive((index) => Math.min(index + 1, results.length - 1));
            }
            if (event.key === 'ArrowUp' && results.length) {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            }
            if (event.key === 'Enter' && expanded && results[active]) {
              event.preventDefault();
              selectOption(results[active]);
            }
          }}
        />
      </PopoverAnchor>
      <PopoverPortal>
        <PopoverContent
          className={clsx(styles.suggestions, contentClassName)}
          onOpenAutoFocus={(event): void => event.preventDefault()}
          align="start"
          sideOffset={4}
        >
          <div
            id={`${listId}-listbox`}
            role="listbox"
            aria-label={ariaLabel ?? label}
          >
            {results.map((option, index) => (
              <button
                type="button"
                id={`${listId}-option-${index}`}
                role="option"
                aria-selected={selectedValue === option.id || index === active}
                disabled={option.disabled}
                key={option.id}
                className={clsx(styles.option, optionClassName)}
                onMouseEnter={(): void => setActive(index)}
                onClick={(): void => selectOption(option)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </PopoverContent>
      </PopoverPortal>
    </Popover>
  );
}
