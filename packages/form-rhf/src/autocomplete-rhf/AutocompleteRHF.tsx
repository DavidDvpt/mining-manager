import type { AutocompleteProps } from '@em-app/ui';
import { Autocomplete, FormField } from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useController } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Props accepted by {@link AutocompleteRHF}. */
export type AutocompleteRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = Omit<
  AutocompleteProps,
  'name' | 'value' | 'defaultValue' | 'onValueChange' | 'label'
> & {
  name: TName;
  label: string;
  containerClassName?: string;
  /** Visually hide the label while keeping it accessible. */
  labelHidden?: boolean;
};

/** Resolve the display text for the initially selected option. */
function getOptionText(option: AutocompleteProps['options'][number]): string {
  return (
    option.searchText ?? (typeof option.label === 'string' ? option.label : '')
  );
}

/**
 * Bind the generic UI autocomplete to a string field in the current RHF form.
 * The stored field value is the selected option id.
 *
 * @returns The bound autocomplete field.
 */
export function AutocompleteRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  label,
  options,
  containerClassName,
  labelHidden,
  id,
  ...props
}: AutocompleteRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();
  const { field, fieldState } = useController({ name, control: form.control });
  const inputId = id ?? name;
  const fieldValue = typeof field.value === 'string' ? field.value : null;
  const selectedOption = options.find(
    (option): boolean => option.id === fieldValue,
  );

  return (
    <FormField
      id={inputId}
      label={label}
      error={fieldState.error?.message}
      labelHidden={labelHidden}
      className={containerClassName}
    >
      <Autocomplete
        {...props}
        id={inputId}
        name={field.name}
        label={label}
        options={options}
        defaultInputValue={selectedOption ? getOptionText(selectedOption) : ''}
        value={fieldValue}
        onValueChange={field.onChange}
        onBlur={field.onBlur}
        invalid={fieldState.invalid}
        aria-describedby={fieldState.error ? `${inputId}-error` : undefined}
      />
    </FormField>
  );
}
