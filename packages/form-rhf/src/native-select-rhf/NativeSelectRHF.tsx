import type { SelectHTMLAttributes } from 'react';
import { FormField, NativeSelect } from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Option rendered by {@link NativeSelectRHF}. */
export type NativeSelectRHFOption = {
  value: string;
  label: string;
};

/** Props accepted by {@link NativeSelectRHF}. */
export type NativeSelectRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'name'> & {
  name: TName;
  label: string;
  inline?: boolean;
  /** Visually hide the label while keeping it accessible. */
  labelHidden?: boolean;
  options: NativeSelectRHFOption[];
};

/**
 * Bind a themed native select to the current RHF form and render its options.
 *
 * @returns The bound native select field.
 */
export function NativeSelectRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  label,
  options,
  className,
  id,
  inline,
  labelHidden,
  ...props
}: NativeSelectRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();
  const fieldState = form.getFieldState(name, form.formState);
  const selectId = id ?? name;

  return (
    <FormField
      id={selectId}
      label={label}
      error={fieldState.error?.message}
      inline={inline}
      labelHidden={labelHidden}
    >
      <NativeSelect
        {...form.register(name)}
        {...props}
        id={selectId}
        invalid={fieldState.invalid}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={fieldState.error ? `${selectId}-error` : undefined}
        className={className}
      >
        {options.map((option): import('react').JSX.Element => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </FormField>
  );
}
