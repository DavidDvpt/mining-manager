import { useFormContext } from 'react-hook-form';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

/**
 * Return the current React Hook Form context and fail clearly when a form
 * wrapper is rendered outside a {@link GenericForm}.
 *
 * @throws Error when no form context is available.
 * @returns The typed form methods for the surrounding form.
 */
export function useSafeFormContext<
  TValues extends FieldValues,
>(): UseFormReturn<TValues> {
  const context = useFormContext<TValues>();

  if (!context) {
    throw new Error(
      'useSafeFormContext must be used inside a GenericForm component.',
    );
  }

  return context;
}
