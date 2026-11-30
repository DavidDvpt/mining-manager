import { clsx } from 'clsx';
import { forwardRef } from 'react';
import { InputBase } from './input-base';
import styles from './input.module.scss';
import type { InputProps } from './input.types';

/**
 * Render a themed input built on top of the unstyled InputBase primitive.
 * Merges the shared stylesheet with caller classes and selects existing text on
 * focus unless the control is disabled, while forwarding refs and native props.
 *
 * @returns The styled input element.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, onFocus, ...props }, ref): import('react').JSX.Element => (
    <InputBase
      ref={ref}
      className={clsx(styles.input, className)}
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
