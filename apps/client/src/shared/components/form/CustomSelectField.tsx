import type { ReactNode } from 'react';
import { useController } from 'react-hook-form';
import {
  FormField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@em-app/ui';
import { useSafeFormContext } from './useSafeFormContext';

export type CustomSelectProps = {
  variant: 'custom';
  name: string;
  label: string;
  trigger: ReactNode;
  options: { value: string; label: string; content?: ReactNode }[];
  selection?: 'replace' | 'append';
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: () => void;
  /** Hide the FormField label visually when an external label is already rendered. */
  labelHidden?: boolean;
};

/** Render React option content with Radix and store a single ID or an ordered list of IDs. */
export function CustomSelectField({
  name,
  label,
  trigger,
  options,
  selection,
  defaultOpen,
  onOpenChange,
  onSelect,
  labelHidden = false,
}: CustomSelectProps): import('react').JSX.Element {
  const form = useSafeFormContext();
  const { field, fieldState } = useController({ name, control: form.control });
  const ids: string[] = Array.isArray(field.value) ? field.value : [];
  const currentValue = selection ? ids[0] : field.value;
  const selectId = name;

  /** Store the chosen ID in the configured shape and notify the caller. */
  const selectOption = (id: string): void => {
    if (!id) return;
    if (!selection) field.onChange(id);
    else
      field.onChange(
        selection === 'append' ? [...ids, id] : [id],
        { shouldDirty: true, shouldValidate: true },
      );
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
          {options.map(({ value, label, content }) => (
            <SelectItem
              key={value}
              value={value}
              textValue={label}
              rich={content != null}
            >
              {content ?? label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
