import type { ReactNode } from 'react';
import type { FieldValues, SubmitHandler } from 'react-hook-form';
import type { ZodType } from 'zod';

/**
 * Props accepted by {@link GenericForm}.
 *
 * @typeParam TInput - Values stored by React Hook Form, as produced by the
 * field defaults.
 * @typeParam TOutput - Values produced by the Zod schema after transformation
 * and handed to `onSubmit`.
 */
export type GenericFormProps<
  TInput extends FieldValues,
  TOutput extends FieldValues = TInput,
> = {
  schema: ZodType<TOutput, TInput>;
  defaultValues: TInput;
  onSubmit: SubmitHandler<TOutput>;
  children: ReactNode;
  className?: string;
};
