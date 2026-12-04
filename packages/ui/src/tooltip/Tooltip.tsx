import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { clsx } from 'clsx';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import {
  TooltipArrowBase,
  TooltipBase,
  TooltipContentBase,
  TooltipProviderBase,
  TooltipTriggerBase,
} from './TooltipBase';
import styles from './tooltip.module.scss';
import type {
  TooltipArrowProps,
  TooltipContentProps,
  TooltipTriggerProps,
} from './tooltip.types';

/** Render the themed tooltip provider; delay settings are forwarded unchanged. */
export const TooltipProvider = TooltipProviderBase;

/** Render the themed tooltip root; visual styling is applied by its content. */
export const Tooltip = TooltipBase;

/**
 * Render the themed tooltip trigger.
 * Styling is left to callers; refs and props are forwarded unchanged.
 *
 * @returns The forwarded tooltip trigger.
 */
export const TooltipTrigger = forwardRef<
  ComponentRef<typeof TooltipPrimitive.Trigger>,
  TooltipTriggerProps
>((props, ref): import('react').JSX.Element => (
  <TooltipTriggerBase ref={ref} {...props} />
));

TooltipTrigger.displayName = 'TooltipTrigger';

/**
 * Render the themed tooltip arrow.
 * Caller classes are merged with the shared arrow styling.
 *
 * @returns The styled tooltip arrow.
 */
export const TooltipArrow = forwardRef<
  ComponentRef<typeof TooltipPrimitive.Arrow>,
  TooltipArrowProps
>(({ className, ...props }, ref): import('react').JSX.Element => (
  <TooltipArrowBase
    ref={ref}
    className={clsx(styles.arrow, className)}
    {...props}
  />
));

TooltipArrow.displayName = 'TooltipArrow';

/**
 * Render themed portalled tooltip content with the shared surface styling.
 * A decorative arrow is appended; caller classes and props are forwarded.
 *
 * @returns The styled portalled tooltip content.
 */
export const TooltipContent = forwardRef<
  ComponentRef<typeof TooltipPrimitive.Content>,
  TooltipContentProps
>(
  (
    { className, sideOffset = 6, children, ...props },
    ref,
  ): import('react').JSX.Element => (
    <TooltipContentBase
      ref={ref}
      sideOffset={sideOffset}
      className={clsx(styles.content, className)}
      {...props}
    >
      {children}
      <TooltipArrow />
    </TooltipContentBase>
  ),
);

TooltipContent.displayName = 'TooltipContent';
