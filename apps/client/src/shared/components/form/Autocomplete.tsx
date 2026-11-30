import { useId, useState, type ReactNode } from 'react';
import { Input } from '@em-app/ui';
import * as Popover from '@radix-ui/react-popover';
import styles from './autocomplete.module.scss';

export type AutocompleteOption = {
  id: string;
  label: ReactNode;
  searchText?: string;
};

/** Filter identified options by text and report a selected ID, supporting keyboard navigation. */
export function Autocomplete({
  label,
  options,
  onSelect,
  optionClassName,
  popoverClassName,
  placeholder,
}: {
  label: string;
  options: AutocompleteOption[];
  onSelect: (id: string) => void;
  optionClassName?: string;
  popoverClassName?: string;
  placeholder?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = options.filter((option) =>
    (
      option.searchText ??
      (typeof option.label === 'string' ? option.label : '')
    )
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const expanded = open && query.length > 0;

  /** Notify the caller of a selected option and clear the search. */
  function select(option: AutocompleteOption) {
    setOpen(false);
    setQuery('');
    onSelect(option.id);
  }

  return (
    <Popover.Root open={expanded} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <Input
          aria-label={label}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={id}
          aria-activedescendant={
            expanded && results[active] ? `${id}-${active}` : undefined
          }
          autoComplete="off"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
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
              select(results[active]);
            }
          }}
        />
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          className={[styles.suggestions, popoverClassName]
            .filter(Boolean)
            .join(' ')}
          onOpenAutoFocus={(event) => event.preventDefault()}
          align="start"
          sideOffset={4}
        >
          <div id={id} role="listbox" aria-label={label}>
            {results.map((option, index) => (
              <button
                type="button"
                className={optionClassName}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === active}
                key={option.id}
                onMouseEnter={() => setActive(index)}
                onClick={() => select(option)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
