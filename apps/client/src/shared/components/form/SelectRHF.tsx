import type { SelectHTMLAttributes } from 'react';
import { FormField, NativeSelect } from '@em-app/ui';
import { CustomSelectField, type CustomSelectProps } from './CustomSelectField';
import { useSafeFormContext } from './useSafeFormContext';

type NativeSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'name'
> & {
  variant?: never;
  name: string;
  label: string;
  inline?: boolean;
  options: Array<{ value: string; label: string }>;
};

/**
 * Bind a native select or a custom option list to the current RHF form.
 * Native selects use the shared UI NativeSelect inside FormField, while custom
 * selects keep their RHF selection logic through CustomSelectField.
 *
 * @returns The bound select field.
 */
export function SelectRHF(
  props: NativeSelectProps | CustomSelectProps,
): import('react').JSX.Element {
  const form = useSafeFormContext();
  if (props.variant === 'custom') return <CustomSelectField {...props} />;
  const { name, label, options, className, id, inline, ...nativeProps } = props;
  const fieldState = form.getFieldState(name, form.formState);
  const selectId = id ?? name;

  return (
    <FormField
      id={selectId}
      label={label}
      error={fieldState.error?.message}
      inline={inline}
    >
      <NativeSelect
        {...form.register(name)}
        {...nativeProps}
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

export default SelectRHF;
