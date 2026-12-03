import type { ReactNode } from 'react';
import { RadioGroup, RadioGroupItem } from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useController } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Props accepted by {@link RadioRHF}. */
export type RadioRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = {
  name: TName;
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
};

/** Props accepted by {@link RadioRHFItem}. */
export type RadioRHFItemProps = {
  value: string;
  children: ReactNode;
  className?: string;
  card?: boolean;
  disabled?: boolean;
};

/**
 * Bind a Radix radio group to one field in the shared form context.
 *
 * @returns The bound radio group.
 */
export function RadioRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  children,
  className,
  'aria-label': ariaLabel,
}: RadioRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();
  const { field } = useController({ name, control: form.control });
  const value = typeof field.value === 'string' ? field.value : '';

  return (
    <RadioGroup
      name={field.name}
      value={value}
      onValueChange={field.onChange}
      onBlur={field.onBlur}
      className={className}
      aria-label={ariaLabel}
    >
      {children}
    </RadioGroup>
  );
}

/**
 * Render a labeled radio or a selectable card inside a `RadioRHF` group.
 *
 * @returns The radio item.
 */
export function RadioRHFItem({
  value,
  children,
  className,
  card = false,
  disabled = false,
}: RadioRHFItemProps): import('react').JSX.Element {
  if (card) {
    return (
      <RadioGroupItem
        value={value}
        card
        className={className}
        disabled={disabled}
      >
        {children}
      </RadioGroupItem>
    );
  }
  return (
    <label className={className}>
      <RadioGroupItem value={value} disabled={disabled} />
      {children}
    </label>
  );
}
