import type { ComboboxProps } from '@em-app/ui';
import { Combobox, FormField } from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useController } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Props accepted by {@link ComboboxRHF}. */
export type ComboboxRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = Omit<
  ComboboxProps,
  'name' | 'value' | 'defaultValue' | 'onValueChange' | 'label'
> & {
  name: TName;
  label: string;
  containerClassName?: string;
  /** Visually hide the label while keeping it accessible. */
  labelHidden?: boolean;
};

/**
 * Bind the generic UI combobox to a string field in the current RHF form.
 * Selecting an option stores its canonical value; free text is stored as typed.
 *
 * @returns The bound combobox field.
 */
export function ComboboxRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  label,
  containerClassName,
  labelHidden,
  id,
  ...props
}: ComboboxRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();
  const { field, fieldState } = useController({ name, control: form.control });
  const inputId = id ?? name;

  return (
    <FormField
      id={inputId}
      label={label}
      error={fieldState.error?.message}
      labelHidden={labelHidden}
      className={containerClassName}
    >
      <Combobox
        {...props}
        id={inputId}
        name={field.name}
        label={label}
        value={typeof field.value === 'string' ? field.value : ''}
        onValueChange={field.onChange}
        onBlur={field.onBlur}
        invalid={fieldState.invalid}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={fieldState.error ? `${inputId}-error` : undefined}
      />
    </FormField>
  );
}
