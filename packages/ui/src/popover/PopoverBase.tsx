import * as PopoverPrimitive from '@radix-ui/react-popover';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import type {
  PopoverCloseBaseProps,
  PopoverContentBaseProps,
  PopoverTriggerBaseProps,
} from './popover.types';

/** Render the unstyled Radix popover root. */
export const PopoverBase = PopoverPrimitive.Root;

/** Render the unstyled Radix popover anchor. */
export const PopoverAnchorBase = PopoverPrimitive.Anchor;

/** Render the unstyled Radix popover portal. */
export const PopoverPortalBase = PopoverPrimitive.Portal;

/**
 * Render the unstyled Radix popover trigger.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix popover trigger.
 */
export const PopoverTriggerBase = forwardRef<
  ComponentRef<typeof PopoverPrimitive.Trigger>,
  PopoverTriggerBaseProps
>((props, ref): import('react').JSX.Element => (
  <PopoverPrimitive.Trigger ref={ref} {...props} />
));

PopoverTriggerBase.displayName = 'PopoverTriggerBase';

/**
 * Render the unstyled Radix popover content.
 * Props and refs are forwarded unchanged; callers decide portal/positioning.
 *
 * @returns The forwarded Radix popover content.
 */
export const PopoverContentBase = forwardRef<
  ComponentRef<typeof PopoverPrimitive.Content>,
  PopoverContentBaseProps
>((props, ref): import('react').JSX.Element => (
  <PopoverPrimitive.Content ref={ref} {...props} />
));

PopoverContentBase.displayName = 'PopoverContentBase';

/**
 * Render the unstyled Radix popover close control.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix popover close control.
 */
export const PopoverCloseBase = forwardRef<
  ComponentRef<typeof PopoverPrimitive.Close>,
  PopoverCloseBaseProps
>((props, ref): import('react').JSX.Element => (
  <PopoverPrimitive.Close ref={ref} {...props} />
));

PopoverCloseBase.displayName = 'PopoverCloseBase';
