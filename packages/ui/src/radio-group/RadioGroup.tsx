import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import { clsx } from 'clsx';
import { forwardRef, type ElementRef } from 'react';
import type { RadioGroupItemProps } from './radio-group.types';
import styles from './radio-group.module.scss';

/** Render a shared Radix radio-group container. */
export const RadioGroup = RadioGroupPrimitive.Root;

/** Render a Radix radio item with an optional standard indicator and styling. */
export const RadioGroupItem = forwardRef<
  ElementRef<typeof RadioGroupPrimitive.Item>,
  RadioGroupItemProps
>(function RadioGroupItem(
  { className, children, card = false, ...props },
  ref,
): import('react').JSX.Element {
  return (
    <RadioGroupPrimitive.Item
      ref={ref}
      className={clsx(!card && styles.item, className)}
      {...props}
    >
      {!card && <RadioGroupPrimitive.Indicator className={styles.indicator} />}
      {children}
    </RadioGroupPrimitive.Item>
  );
});

RadioGroupItem.displayName = 'RadioGroupItem';
