import type { Key, ReactNode } from 'react';
import type { FieldValues, SubmitHandler } from 'react-hook-form';
import type { ZodType } from 'zod';

/**
 * Props accepted by {@link ModalForm}.
 *
 * The modal and form surfaces are configured together so callers can render a
 * complete validated dialog in one component. The default action row is shown
 * unless `actions` is provided; pass `null` to hide it and a node to replace it.
 *
 * @typeParam TInput - Values stored by React Hook Form, as produced by the
 * field defaults.
 * @typeParam TOutput - Values produced by the Zod schema after transformation
 * and handed to `onSubmit`.
 */
export type ModalFormProps<
  TInput extends FieldValues,
  TOutput extends FieldValues = TInput,
> = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  noClose?: boolean;
  closeLabel?: string;
  className?: string;
  schema: ZodType<TOutput, TInput>;
  defaultValues: TInput;
  onSubmit: SubmitHandler<TOutput>;
  children: ReactNode;
  formKey?: Key;
  formClassName?: string;
  pending?: boolean;
  submitLabel: string;
  cancelLabel?: string;
  onCancel?: () => void;
  submitDisabled?: boolean;
  cancelDisabled?: boolean;
  align?: 'center' | 'right';
  actionsClassName?: string;
  fullWidth?: boolean;
  actions?: ReactNode;
};
