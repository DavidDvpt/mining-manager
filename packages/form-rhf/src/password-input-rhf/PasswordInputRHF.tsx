import type { ChangeEvent, InputHTMLAttributes, ReactNode } from 'react';
import { FormField, PasswordInput } from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Props accepted by {@link PasswordInputRHF}. */
export type PasswordInputRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'type'> & {
  name: TName;
  label: ReactNode;
  containerClassName?: string;
  /** Visually hide the label while keeping it accessible. */
  labelHidden?: boolean;
  /** Accessible label for the button that reveals the password. */
  showPasswordLabel: string;
  /** Accessible label for the button that hides the password. */
  hidePasswordLabel: string;
};

/**
 * Bind the themed password input to the current RHF form. Visibility labels are
 * required from the caller so no translation layer is embedded in the package.
 *
 * @returns The bound password form field.
 */
export function PasswordInputRHF<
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
  showPasswordLabel,
  hidePasswordLabel,
  ...props
}: PasswordInputRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();
  const fieldState = form.getFieldState(name, form.formState);
  const inputId = id ?? name;
  const registration = form.register(name);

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
      <PasswordInput
        {...registration}
        {...props}
        id={inputId}
        invalid={fieldState.invalid}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={fieldState.error ? `${inputId}-error` : undefined}
        onChange={handleChange}
        className={className}
        showPasswordLabel={showPasswordLabel}
        hidePasswordLabel={hidePasswordLabel}
      />
    </FormField>
  );
}
