import { clsx } from 'clsx';
import { Button } from '@em-app/ui';
import type { MouseEventHandler } from 'react';
import styles from './form-buttons-section.module.scss';

type FormButtonsSectionBaseProps = {
  className?: string;
  submitDisabled?: boolean;
  cancelDisabled?: boolean;
  onCancel?: MouseEventHandler<HTMLButtonElement>;
  align?: 'center' | 'right';
};

type SingleButtonProps = {
  cancelVisible: false;
  fullWidth?: boolean;
  submitLabel: string;
  cancelLabel?: never;
};

type TwoButtonProps = {
  cancelVisible?: true;
  fullWidth?: never;
  submitLabel: string;
  cancelLabel: string;
};

/** Props accepted by the form action row, including its required labels. */
export type FormButtonsSectionProps = FormButtonsSectionBaseProps &
  (SingleButtonProps | TwoButtonProps);

/**
 * Render a form action row with optional cancellation and configurable
 * alignment. Labels are always supplied by the caller so the component stays
 * independent from any translation layer.
 *
 * @returns The form action buttons.
 */
export function FormButtonsSection({
  className,
  submitDisabled = false,
  cancelDisabled = false,
  cancelVisible = true,
  fullWidth,
  onCancel,
  cancelLabel,
  submitLabel,
  align = 'center',
}: FormButtonsSectionProps): import('react').JSX.Element {
  const shouldUseFullWidth = fullWidth === true && cancelVisible === false;

  return (
    <div
      className={clsx(
        styles.actions,
        align === 'right' && styles.alignRight,
        shouldUseFullWidth && styles.fullWidth,
        className,
      )}
    >
      {cancelVisible ? (
        <Button
          type="reset"
          variant="ternary"
          size="default"
          onClick={onCancel}
          disabled={cancelDisabled}
          className={styles.button}
        >
          {cancelLabel}
        </Button>
      ) : null}
      <Button
        type="submit"
        variant="primary"
        size="default"
        disabled={submitDisabled}
        className={styles.button}
      >
        {submitLabel}
      </Button>
    </div>
  );
}
