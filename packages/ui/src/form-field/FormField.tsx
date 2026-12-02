import { clsx } from 'clsx';
import { Label } from '../label/Label';
import styles from './form-field.module.scss';
import type { FormFieldProps } from './form-field.types';

/**
 * Render a form field composed of a themed label, the control, and an optional
 * validation message. The error is announced with role="alert" and receives the
 * deterministic `${id}-error` identifier so controls can reference it through
 * aria-describedby.
 *
 * @returns The form field layout.
 */
export function FormField({
  id,
  label,
  error,
  required = false,
  inline = false,
  labelHidden = false,
  className,
  labelClassName,
  labelStart,
  labelEnd,
  labelTop,
  labelBottom,
  children,
}: FormFieldProps): import('react').JSX.Element {
  return (
    <div className={clsx(styles.field, inline && styles.inline, className)}>
      <Label
        htmlFor={id}
        required={required}
        className={clsx(styles.label, labelHidden && styles.visuallyHidden)}
        labelClassName={labelClassName}
        start={labelStart}
        end={labelEnd}
        top={labelTop}
        bottom={labelBottom}
      >
        {label}
      </Label>
      <div className={styles.control}>{children}</div>
      {error ? (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {String(error)}
        </p>
      ) : null}
    </div>
  );
}
