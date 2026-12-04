import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import type {
  TooltipArrowBaseProps,
  TooltipContentBaseProps,
  TooltipTriggerBaseProps,
} from './tooltip.types';

/** Render the unstyled Radix tooltip provider used to share delay settings. */
export const TooltipProviderBase = TooltipPrimitive.Provider;

/** Render the unstyled Radix tooltip root. */
export const TooltipBase = TooltipPrimitive.Root;

/**
 * Render the unstyled Radix tooltip trigger.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix tooltip trigger.
 */
export const TooltipTriggerBase = forwardRef<
  ComponentRef<typeof TooltipPrimitive.Trigger>,
  TooltipTriggerBaseProps
>((props, ref): import('react').JSX.Element => (
  <TooltipPrimitive.Trigger ref={ref} {...props} />
));

TooltipTriggerBase.displayName = 'TooltipTriggerBase';

/**
 * Render the unstyled portalled Radix tooltip content.
 * The portal is always rendered; positioning and children are left to the caller.
 *
 * @returns The portalled Radix tooltip content.
 */
export const TooltipContentBase = forwardRef<
  ComponentRef<typeof TooltipPrimitive.Content>,
  TooltipContentBaseProps
>((props, ref): import('react').JSX.Element => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content ref={ref} {...props} />
  </TooltipPrimitive.Portal>
));

TooltipContentBase.displayName = 'TooltipContentBase';

/**
 * Render the unstyled Radix tooltip arrow.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix tooltip arrow.
 */
export const TooltipArrowBase = forwardRef<
  ComponentRef<typeof TooltipPrimitive.Arrow>,
  TooltipArrowBaseProps
>((props, ref): import('react').JSX.Element => (
  <TooltipPrimitive.Arrow ref={ref} {...props} />
));

TooltipArrowBase.displayName = 'TooltipArrowBase';
