import { clsx } from 'clsx';
import { forwardRef } from 'react';
import { InputBase } from './InputBase';
import styles from './input.module.scss';
import type { InputProps } from './input.types';

/**
 * Render a themed input built on top of the unstyled InputBase primitive.
 * Merges the shared stylesheet with caller classes, exposes the invalid visual
 * state through data attributes, and selects existing text on focus unless the
 * control is disabled. Refs and native props are forwarded unchanged.
 *
 * @returns The styled input element.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, onFocus, ...props }, ref): import('react').JSX.Element => (
    <InputBase
      ref={ref}
      className={clsx(styles.input, invalid && styles.invalid, className)}
      data-invalid={invalid || undefined}
      {...props}
      onFocus={(event): void => {
        onFocus?.(event);
        if (!event.currentTarget.disabled) {
          event.currentTarget.select();
        }
      }}
    />
  ),
);

Input.displayName = 'Input';
