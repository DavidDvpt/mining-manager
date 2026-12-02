import * as SelectPrimitive from '@radix-ui/react-select';
import { clsx } from 'clsx';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import {
  SelectBase,
  SelectContentBase,
  SelectItemBase,
  SelectTriggerBase,
  SelectValueBase,
} from './SelectBase';
import styles from './select.module.scss';
import type {
  SelectContentProps,
  SelectItemProps,
  SelectTriggerProps,
} from './select.types';

/** Render the themed select root; visual states are applied by its child parts. */
export const Select = SelectBase;

/** Render the selected value inside a themed select trigger. */
export const SelectValue = SelectValueBase;

/**
 * Render a themed select trigger built on the unstyled SelectTriggerBase.
 * The shared trigger styling is merged with caller classes and a decorative
 * chevron is appended. Props and refs are forwarded unchanged.
 *
 * @returns The styled Radix trigger.
 */
export const SelectTrigger = forwardRef<
  ComponentRef<typeof SelectPrimitive.Trigger>,
  SelectTriggerProps
>(({ className, children, ...props }, ref): import('react').JSX.Element => (
  <SelectTriggerBase
    ref={ref}
    className={clsx(styles.trigger, className)}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className={styles.icon} aria-hidden="true" />
    </SelectPrimitive.Icon>
  </SelectTriggerBase>
));

SelectTrigger.displayName = 'SelectTrigger';

/**
 * Render the themed portalled select list built on SelectContentBase.
 * Keeps the popper positioning and wraps options with scroll buttons and a
 * viewport. Caller props can override the defaults, including `position`.
 *
 * @returns The styled Radix content.
 */
export const SelectContent = forwardRef<
  ComponentRef<typeof SelectPrimitive.Content>,
  SelectContentProps
>(({ className, children, ...props }, ref): import('react').JSX.Element => (
  <SelectContentBase
    ref={ref}
    position="popper"
    className={clsx(styles.content, className)}
    {...props}
  >
    <SelectPrimitive.ScrollUpButton className={styles.scrollButton}>
      <ChevronUp size={16} aria-hidden="true" />
    </SelectPrimitive.ScrollUpButton>
    <SelectPrimitive.Viewport className={styles.viewport}>
      {children}
    </SelectPrimitive.Viewport>
    <SelectPrimitive.ScrollDownButton className={styles.scrollButton}>
      <ChevronDown size={16} aria-hidden="true" />
    </SelectPrimitive.ScrollDownButton>
  </SelectContentBase>
));

SelectContent.displayName = 'SelectContent';

/**
 * Render one themed select option built on the unstyled SelectItemBase.
 * When `rich` is set, React children are wrapped in a full-width container so
 * complex option content can lay itself out inside the Radix item text.
 *
 * @returns The styled Radix item.
 */
export const SelectItem = forwardRef<
  ComponentRef<typeof SelectPrimitive.Item>,
  SelectItemProps
>(
  ({ className, children, rich, ...props }, ref): import('react').JSX.Element => (
    <SelectItemBase
      ref={ref}
      className={clsx(styles.item, className)}
      {...props}
    >
      <SelectPrimitive.ItemText asChild={rich}>
        {rich ? (
          <div className={styles.richItemContent}>{children}</div>
        ) : (
          children
        )}
      </SelectPrimitive.ItemText>
    </SelectItemBase>
  ),
);

SelectItem.displayName = 'SelectItem';
