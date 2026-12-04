import { Modal } from '@em-app/ui';
import { FormButtonsSection } from '../form-buttons-section';
import { GenericForm } from '../generic-form';
import type { ModalFormProps } from './modal-form.types';
import type { FieldValues } from 'react-hook-form';

/**
 * Render a controlled modal containing a validated React Hook Form and its
 * action row. The default buttons are hidden when `actions` is `null` and
 * replaced when a custom action node is provided.
 *
 * While `pending` is true, the default actions are disabled and every dialog
 * dismissal is blocked so an in-flight submission cannot lose its draft.
 *
 * @returns The modal, form provider and action row.
 */
export function ModalForm<
  TInput extends FieldValues,
  TOutput extends FieldValues = TInput,
>({
  open,
  onOpenChange,
  title,
  description,
  noClose = false,
  closeLabel,
  className,
  schema,
  defaultValues,
  onSubmit,
  children,
  formKey,
  formClassName,
  pending = false,
  submitLabel,
  cancelLabel,
  onCancel,
  submitDisabled = false,
  cancelDisabled = false,
  align = 'center',
  actionsClassName,
  fullWidth,
  actions,
}: ModalFormProps<TInput, TOutput>): import('react').JSX.Element {
  /** Keep the dialog open while a submission is in flight. */
  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen && pending) return;
    onOpenChange(nextOpen);
  };

  /** Prefer the caller's cancel handler and fall back to closing the dialog. */
  const handleCancel = (): void => {
    if (pending) return;
    if (onCancel) onCancel();
    else onOpenChange(false);
  };

  const defaultActions =
    actions === undefined ? (
      cancelLabel ? (
        <FormButtonsSection
          align={align}
          className={actionsClassName}
          submitLabel={submitLabel}
          cancelLabel={cancelLabel}
          onCancel={handleCancel}
          submitDisabled={pending || submitDisabled}
          cancelDisabled={pending || cancelDisabled}
        />
      ) : (
        <FormButtonsSection
          align={align}
          className={actionsClassName}
          submitLabel={submitLabel}
          cancelVisible={false}
          fullWidth={fullWidth}
          onCancel={handleCancel}
          submitDisabled={pending || submitDisabled}
          cancelDisabled={pending || cancelDisabled}
        />
      )
    ) : (
      actions
    );

  return (
    <Modal
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
      noClose={noClose || pending}
      closeLabel={closeLabel}
      className={className}
    >
      <GenericForm<TInput, TOutput>
        key={formKey}
        schema={schema}
        defaultValues={defaultValues}
        onSubmit={onSubmit}
        className={formClassName}
      >
        {children}
        {defaultActions}
      </GenericForm>
    </Modal>
  );
}

export default ModalForm;
