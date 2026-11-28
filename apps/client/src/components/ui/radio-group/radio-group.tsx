import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import type { ComponentPropsWithoutRef, ElementRef } from 'react';
import { forwardRef } from 'react';

import styles from './radio-group.module.scss';

/** Render a shared Radix radio-group container. */
export const RadioGroup = RadioGroupPrimitive.Root;

/** Render a Radix radio item with an optional standard indicator and styling. */
export const RadioGroupItem = forwardRef<
  ElementRef<typeof RadioGroupPrimitive.Item>,
  ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item> & { card?: boolean }
>(function RadioGroupItem(
  { className, children, card = false, ...props },
  ref,
): import('react').JSX.Element {
  return (
    <RadioGroupPrimitive.Item
      ref={ref}
      className={[!card && styles.item, className].filter(Boolean).join(' ')}
      {...props}
    >
      {!card && <RadioGroupPrimitive.Indicator className={styles.indicator} />}
      {children}
    </RadioGroupPrimitive.Item>
  );
});

RadioGroupItem.displayName = RadioGroupPrimitive.Item.displayName;
