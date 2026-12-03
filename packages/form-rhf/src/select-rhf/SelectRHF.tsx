import type { ReactNode } from 'react';
import {
  FormField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@em-app/ui';
import type { FieldPath, FieldValues } from 'react-hook-form';
import { useController } from 'react-hook-form';
import { useSafeFormContext } from '../generic-form/useSafeFormContext';

/** Option rendered by {@link SelectRHF}, optionally with rich content. */
export type SelectRHFOption = {
  value: string;
  label: string;
  content?: ReactNode;
};

/** Props accepted by {@link SelectRHF}. */
export type SelectRHFProps<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
> = {
  name: TName;
  label: string;
  trigger: ReactNode;
  options: SelectRHFOption[];
  /** Store only the first selected id or append ids in selection order. */
  selection?: 'replace' | 'append';
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: () => void;
  /** Visually hide the FormField label when an external label is rendered. */
  labelHidden?: boolean;
};

/**
 * Bind a themed Radix select with a custom trigger to the current RHF form.
 * The field stores a single id by default, or an ordered list of ids when a
 * selection mode is provided.
 *
 * @returns The bound custom select field.
 */
export function SelectRHF<
  TValues extends FieldValues = FieldValues,
  TName extends FieldPath<TValues> = FieldPath<TValues>,
>({
  name,
  label,
  trigger,
  options,
  selection,
  defaultOpen,
  onOpenChange,
  onSelect,
  labelHidden = false,
}: SelectRHFProps<TValues, TName>): import('react').JSX.Element {
  const form = useSafeFormContext<TValues>();
  const { field, fieldState } = useController({ name, control: form.control });
  const ids: string[] = Array.isArray(field.value) ? field.value : [];
  const currentValue = selection ? ids[0] : field.value;
  const selectId = name;

  /** Store the chosen id in the configured shape and notify the caller. */
  const selectOption = (id: string): void => {
    if (!id) return;
    if (!selection) field.onChange(id);
    else
      field.onChange(selection === 'append' ? [...ids, id] : [id], {
        shouldDirty: true,
        shouldValidate: true,
      });
    onSelect?.();
  };

  return (
    <FormField id={selectId} label={label} labelHidden={labelHidden}>
      <Select
        value={selection === 'append' ? '' : (currentValue ?? '')}
        onValueChange={selectOption}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        disabled={!options.length}
      >
        <SelectTrigger
          id={selectId}
          ref={field.ref}
          onBlur={field.onBlur}
          aria-label={label}
          aria-invalid={fieldState.invalid || undefined}
        >
          {trigger}
        </SelectTrigger>
        <SelectContent>
          {options.map(({ value, label: optionLabel, content }) => (
            <SelectItem
              key={value}
              value={value}
              textValue={optionLabel}
              rich={content != null}
            >
              {content ?? optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
