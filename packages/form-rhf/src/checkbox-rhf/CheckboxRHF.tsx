import { clsx } from 'clsx';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Checkbox } from '@em-app/ui';
import type { FieldPath, FieldPathValue, FieldValues } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';
import styles from './checkbox-rhf.module.scss';

/** Props accepted by {@link CheckboxRHF}. */
export type CheckboxRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = {
  name: TName;
  label?: ReactNode;
  /** Store the checkbox as part of an array field instead of a boolean. */
  checkedValue?: string;
  /** Override the rendered state without changing the form value. */
  checked?: boolean;
  /** When false, the checkbox is rendered but excluded from form submission. */
  bindToForm?: boolean;
  disabled?: boolean;
  wrapperClassName?: string;
  labelClassName?: string;
  onCheckedChange?: (checked: boolean) => void;
};

/**
 * Bind or control a checkbox while optionally excluding it from form state.
 * A `checkedValue` switches the bound field to an array of selected values;
 * otherwise the field stores a boolean.
 *
 * @returns The checkbox and its optional label.
 */
export function CheckboxRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  label,
  checkedValue,
  checked,
  bindToForm = true,
  disabled = false,
  wrapperClassName,
  labelClassName,
  onCheckedChange,
}: CheckboxRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();

  useEffect((): void => {
    if (bindToForm) form.register(name);
  }, [bindToForm, form, name]);

  const fieldValue: unknown = form.watch(name);
  const formValue =
    bindToForm && checkedValue
      ? Array.isArray(fieldValue) && fieldValue.includes(checkedValue)
      : bindToForm
        ? Boolean(fieldValue)
        : false;
  const value = checked ?? formValue;

  /** Store the checkbox value in RHF and notify the consumer of the new state. */
  const handleCheckedChange = (nextChecked: boolean): void => {
    const nextValue = checkedValue
      ? nextChecked
        ? [...(Array.isArray(fieldValue) ? fieldValue : []), checkedValue]
        : (Array.isArray(fieldValue) ? fieldValue : []).filter(
            (currentValue): boolean => currentValue !== checkedValue,
          )
      : nextChecked;
    if (bindToForm) {
      form.setValue(name, nextValue as FieldPathValue<TValues, TName>, {
        shouldDirty: true,
        shouldTouch: true,
        shouldValidate: true,
      });
    }
    onCheckedChange?.(nextChecked);
  };

  const id = checkedValue ? `${name}-${checkedValue}` : name;
  return (
    <div className={clsx(styles.wrapper, wrapperClassName)}>
      <Checkbox
        id={id}
        checked={value}
        disabled={disabled}
        onCheckedChange={handleCheckedChange}
      />
      {label ? (
        <label htmlFor={id} className={clsx(styles.label, labelClassName)}>
          {label}
        </label>
      ) : null}
    </div>
  );
}
