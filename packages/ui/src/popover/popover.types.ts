import type * as PopoverPrimitive from '@radix-ui/react-popover';
import type { ComponentPropsWithoutRef } from 'react';

/** Props accepted by the unstyled Radix popover root. */
export type PopoverBaseProps = ComponentPropsWithoutRef<
  typeof PopoverPrimitive.Root
>;

/** Props accepted by the unstyled Radix popover anchor. */
export type PopoverAnchorBaseProps = ComponentPropsWithoutRef<
  typeof PopoverPrimitive.Anchor
>;

/** Props accepted by the unstyled Radix popover trigger. */
export type PopoverTriggerBaseProps = ComponentPropsWithoutRef<
  typeof PopoverPrimitive.Trigger
>;

/** Props accepted by the unstyled Radix popover portal. */
export type PopoverPortalBaseProps = ComponentPropsWithoutRef<
  typeof PopoverPrimitive.Portal
>;

/** Props accepted by the unstyled Radix popover content. */
export type PopoverContentBaseProps = ComponentPropsWithoutRef<
  typeof PopoverPrimitive.Content
>;

/** Props accepted by the unstyled Radix popover close button. */
export type PopoverCloseBaseProps = ComponentPropsWithoutRef<
  typeof PopoverPrimitive.Close
>;

/** Props accepted by the themed popover root. */
export type PopoverProps = PopoverBaseProps;

/** Props accepted by the themed popover anchor. */
export type PopoverAnchorProps = PopoverAnchorBaseProps;

/** Props accepted by the themed popover trigger. */
export type PopoverTriggerProps = PopoverTriggerBaseProps;

/** Props accepted by the themed popover portal. */
export type PopoverPortalProps = PopoverPortalBaseProps;

/** Props accepted by the themed popover content. */
export type PopoverContentProps = PopoverContentBaseProps;

/** Props accepted by the themed popover close button. */
export type PopoverCloseProps = PopoverCloseBaseProps;
