import type { ChangeEvent, InputHTMLAttributes, ReactNode } from 'react';
import { FormField, Input, PasswordInput } from '@em-app/ui';
import { useTranslations } from '@/i18n/useTranslations';
import { useSafeFormContext } from './useSafeFormContext';

type InputRHFProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'name'> & {
  name: string;
  label: ReactNode;
  containerClassName?: string;
};

/**
 * Bind an input to the current RHF form and render it with the shared form field
 * layout. Password fields are delegated to the password input so it owns the
 * visibility toggle, while numeric fields are parsed before being stored.
 *
 * @returns The bound form field.
 */
export function InputRHF({
  name,
  label,
  className,
  containerClassName,
  id,
  onChange,
  ...props
}: InputRHFProps): import('react').JSX.Element {
  const form = useSafeFormContext();
  const { t } = useTranslations();
  const fieldState = form.getFieldState(name, form.formState);
  const inputId = id ?? name;
  const { type, ...rest } = props;
  const isPasswordField = type === 'password';
  const registration = form.register(name, {
    setValueAs: (value: unknown): unknown => {
      if (type !== 'number') return value;
      if (value === '') return undefined;
      const parsedValue = Number(value);
      return Number.isFinite(parsedValue) ? parsedValue : undefined;
    },
  });

  const controlProps = {
    ...registration,
    ...rest,
    id: inputId,
    invalid: fieldState.invalid,
    'aria-invalid': fieldState.invalid || undefined,
    'aria-describedby': fieldState.error ? `${inputId}-error` : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement>): void => {
      void registration.onChange(event);
      onChange?.(event);
    },
    className,
  };

  return (
    <FormField
      id={inputId}
      label={label}
      error={fieldState.error?.message}
      className={containerClassName}
    >
      {isPasswordField ? (
        <PasswordInput
          {...controlProps}
          showPasswordLabel={t('AUTH.SIGNIN.SHOW_PASSWORD')}
          hidePasswordLabel={t('AUTH.SIGNIN.HIDE_PASSWORD')}
        />
      ) : (
        <Input {...controlProps} type={type} />
      )}
    </FormField>
  );
}
