import type { ChangeEvent, InputHTMLAttributes, ReactNode } from 'react';
import { FormField, Input } from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Props accepted by {@link InputRHF}. */
export type InputRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = Omit<InputHTMLAttributes<HTMLInputElement>, 'name'> & {
  name: TName;
  label: ReactNode;
  containerClassName?: string;
  /** Visually hide the label while keeping it accessible. */
  labelHidden?: boolean;
};

/**
 * Bind a themed input to the current RHF form and render it inside the shared
 * form field layout. Password fields should use `PasswordInputRHF` so the
 * visibility labels are supplied by the caller. Numeric fields are parsed into
 * numbers before being stored.
 *
 * @returns The bound form field.
 */
export function InputRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  label,
  className,
  containerClassName,
  labelHidden,
  id,
  onChange,
  ...props
}: InputRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();
  const fieldState = form.getFieldState(name, form.formState);
  const inputId = id ?? name;
  const { type, ...rest } = props;
  const registration = form.register(name, {
    setValueAs: (value: unknown): unknown => {
      if (type !== 'number') return value;
      if (value === '') return undefined;
      const parsedValue = Number(value);
      return Number.isFinite(parsedValue) ? parsedValue : undefined;
    },
  });

  /** Forward the RHF registration change before notifying the caller. */
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    void registration.onChange(event);
    onChange?.(event);
  };

  return (
    <FormField
      id={inputId}
      label={label}
      error={fieldState.error?.message}
      labelHidden={labelHidden}
      className={containerClassName}
    >
      <Input
        {...registration}
        {...rest}
        id={inputId}
        type={type}
        invalid={fieldState.invalid}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={fieldState.error ? `${inputId}-error` : undefined}
        onChange={handleChange}
        className={className}
      />
    </FormField>
  );
}
