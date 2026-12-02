import { clsx } from 'clsx';
import { forwardRef } from 'react';
import { NativeSelectBase } from './NativeSelectBase';
import styles from './native-select.module.scss';
import type { NativeSelectProps } from './native-select.types';

/**
 * Render a themed native select built on top of the unstyled NativeSelectBase.
 * Merges shared styles with caller classes and exposes the invalid visual state
 * through data attributes. Props and refs are forwarded unchanged.
 *
 * @returns The styled native select element.
 */
export const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, invalid, ...props }, ref): import('react').JSX.Element => (
    <NativeSelectBase
      ref={ref}
      className={clsx(styles.select, invalid && styles.invalid, className)}
      data-invalid={invalid || undefined}
      {...props}
    />
  ),
);

NativeSelect.displayName = 'NativeSelect';
