import type { ReactNode } from 'react';
import { FormField, Switch } from '@em-app/ui';
import type { SwitchProps } from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useController } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Props accepted by {@link SwitchRHF}. */
export type SwitchRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = Omit<
  SwitchProps,
  'name' | 'checked' | 'defaultChecked' | 'onCheckedChange'
> & {
  name: TName;
  label: ReactNode;
  containerClassName?: string;
  /** Visually hide the label while keeping it accessible. */
  labelHidden?: boolean;
};

/**
 * Bind a themed switch to a boolean field in the current RHF form.
 *
 * @returns The bound switch field.
 */
export function SwitchRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  label,
  containerClassName,
  labelHidden,
  id,
  ...props
}: SwitchRHFProps<TValues, TName>): import('react').JSX.Element {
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
      <Switch
        {...props}
        id={inputId}
        ref={field.ref}
        name={field.name}
        checked={Boolean(field.value)}
        onCheckedChange={field.onChange}
        onBlur={field.onBlur}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={fieldState.error ? `${inputId}-error` : undefined}
      />
    </FormField>
  );
}
