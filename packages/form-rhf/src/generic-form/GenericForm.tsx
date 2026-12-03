import { zodResolver } from '@hookform/resolvers/zod';
import { clsx } from 'clsx';
import { FormProvider, useForm } from 'react-hook-form';
import type { DefaultValues, FieldValues } from 'react-hook-form';
import type { GenericFormProps } from './generic-form.types';

/**
 * Provide a typed React Hook Form context backed by a Zod schema.
 *
 * The form values are typed as `TInput`, while `onSubmit` receives the parsed
 * `TOutput` produced by the schema. Validation is delegated to `zodResolver`.
 *
 * @returns The form provider wrapping the rendered `<form>`.
 */
export function GenericForm<
  TInput extends FieldValues,
  TOutput extends FieldValues = TInput,
>({
  schema,
  defaultValues,
  onSubmit,
  children,
  className,
}: GenericFormProps<TInput, TOutput>): import('react').JSX.Element {
  const methods = useForm<TInput, unknown, TOutput>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues as DefaultValues<TInput>,
  });

  return (
    <FormProvider {...methods}>
      <form
        className={clsx(className)}
        onSubmit={methods.handleSubmit(onSubmit)}
      >
        {children}
      </form>
    </FormProvider>
  );
}
