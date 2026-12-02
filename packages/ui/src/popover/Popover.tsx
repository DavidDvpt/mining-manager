import * as PopoverPrimitive from '@radix-ui/react-popover';
import { clsx } from 'clsx';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import {
  PopoverAnchorBase,
  PopoverBase,
  PopoverCloseBase,
  PopoverContentBase,
  PopoverPortalBase,
  PopoverTriggerBase,
} from './PopoverBase';
import styles from './popover.module.scss';
import type {
  PopoverContentProps,
  PopoverTriggerProps,
} from './popover.types';

/** Render the themed popover root. */
export const Popover = PopoverBase;

/** Render the themed popover anchor. */
export const PopoverAnchor = PopoverAnchorBase;

/** Render the themed popover portal. */
export const PopoverPortal = PopoverPortalBase;

/** Render the themed popover close control. */
export const PopoverClose = PopoverCloseBase;

/**
 * Render the themed popover trigger.
 * Styling is left to callers; refs and props are forwarded unchanged.
 *
 * @returns The forwarded popover trigger.
 */
export const PopoverTrigger = forwardRef<
  ComponentRef<typeof PopoverPrimitive.Trigger>,
  PopoverTriggerProps
>((props, ref): import('react').JSX.Element => (
  <PopoverTriggerBase ref={ref} {...props} />
));

PopoverTrigger.displayName = 'PopoverTrigger';

/**
 * Render themed popover content with the shared surface styling.
 * Callers provide positioning and portal behavior; class names are merged.
 *
 * @returns The styled popover content.
 */
export const PopoverContent = forwardRef<
  ComponentRef<typeof PopoverPrimitive.Content>,
  PopoverContentProps
>(({ className, ...props }, ref): import('react').JSX.Element => (
  <PopoverContentBase
    ref={ref}
    className={clsx(styles.content, className)}
    {...props}
  />
));

PopoverContent.displayName = 'PopoverContent';
