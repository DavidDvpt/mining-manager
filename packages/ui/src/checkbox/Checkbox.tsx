import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { clsx } from 'clsx';
import { Check } from 'lucide-react';
import { forwardRef, type ComponentRef } from 'react';
import type { CheckboxProps } from './checkbox.types';
import styles from './checkbox.module.scss';

/**
 * Render the shared accessible checkbox primitive.
 * The shared checkbox styling is merged with caller classes; props and refs are
 * forwarded unchanged so the control can be used with or without React Hook Form.
 *
 * @returns The styled Radix checkbox.
 */
export const Checkbox = forwardRef<
  ComponentRef<typeof CheckboxPrimitive.Root>,
  CheckboxProps
>(({ className, ...props }, ref): import('react').JSX.Element => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={clsx(styles.checkbox, className)}
    {...props}
  >
    <CheckboxPrimitive.Indicator className={styles.indicator}>
      <Check size={14} strokeWidth={3} />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));

Checkbox.displayName = 'Checkbox';
