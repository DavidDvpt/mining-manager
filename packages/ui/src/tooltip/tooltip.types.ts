import type * as TooltipPrimitive from '@radix-ui/react-tooltip';
import type { ComponentPropsWithoutRef } from 'react';

/** Props accepted by the unstyled Radix tooltip provider. */
export type TooltipProviderBaseProps = ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Provider
>;

/** Props accepted by the unstyled Radix tooltip root. */
export type TooltipBaseProps = ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Root
>;

/** Props accepted by the unstyled Radix tooltip trigger. */
export type TooltipTriggerBaseProps = ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Trigger
>;

/** Props accepted by the unstyled portalled Radix tooltip content. */
export type TooltipContentBaseProps = ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Content
>;

/** Props accepted by the unstyled Radix tooltip arrow. */
export type TooltipArrowBaseProps = ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Arrow
>;

/** Props accepted by the themed tooltip provider. */
export type TooltipProviderProps = TooltipProviderBaseProps;

/** Props accepted by the themed tooltip root. */
export type TooltipProps = TooltipBaseProps;

/** Props accepted by the themed tooltip trigger. */
export type TooltipTriggerProps = TooltipTriggerBaseProps;

/** Props accepted by the themed tooltip content, including the arrow offset. */
export type TooltipContentProps = TooltipContentBaseProps;

/** Props accepted by the themed tooltip arrow. */
export type TooltipArrowProps = TooltipArrowBaseProps;
