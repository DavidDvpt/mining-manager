import type { SelectHTMLAttributes } from 'react';
import { FormField } from '@em-app/ui';
import { cn } from '@/lib/utils/styles';
import { CustomSelectField, type CustomSelectProps } from './CustomSelectField';
import { useSafeFormContext } from './useSafeFormContext';
import styles from './select-rhf.module.scss';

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
 * Native selects are rendered inside the shared form field layout, with optional
 * inline labeling.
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
      <select
        {...form.register(name)}
        {...nativeProps}
        id={selectId}
        aria-invalid={fieldState.invalid || undefined}
        aria-describedby={fieldState.error ? `${selectId}-error` : undefined}
        className={cn(
          styles.select,
          fieldState.error && styles.invalid,
          className,
        )}
      >
        {options.map((option): import('react').JSX.Element => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

export default SelectRHF;
