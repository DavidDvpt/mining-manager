import type * as DialogPrimitive from '@radix-ui/react-dialog';
import type { ComponentPropsWithoutRef } from 'react';

/** Props accepted by the unstyled Radix dialog root. */
export type DialogBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Root
>;

/** Props accepted by the unstyled Radix dialog trigger. */
export type DialogTriggerBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Trigger
>;

/** Props accepted by the unstyled Radix dialog portal. */
export type DialogPortalBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Portal
>;

/** Props accepted by the unstyled Radix dialog close control. */
export type DialogCloseBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Close
>;

/** Props accepted by the unstyled Radix dialog overlay. */
export type DialogOverlayBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Overlay
>;

/** Props accepted by the unstyled Radix dialog content. */
export type DialogContentBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Content
>;

/** Props accepted by the unstyled Radix dialog title. */
export type DialogTitleBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Title
>;

/** Props accepted by the unstyled Radix dialog description. */
export type DialogDescriptionBaseProps = ComponentPropsWithoutRef<
  typeof DialogPrimitive.Description
>;

/** Props accepted by the themed dialog root. */
export type DialogProps = DialogBaseProps;

/** Props accepted by the themed dialog trigger. */
export type DialogTriggerProps = DialogTriggerBaseProps;

/** Props accepted by the themed dialog portal. */
export type DialogPortalProps = DialogPortalBaseProps;

/** Props accepted by the themed dialog close control. */
export type DialogCloseProps = DialogCloseBaseProps;

/** Props accepted by the themed dialog overlay. */
export type DialogOverlayProps = DialogOverlayBaseProps;

/** Props accepted by the themed dialog content, including the close label. */
export type DialogContentProps = DialogContentBaseProps & {
  closeLabel?: string;
};

/** Props accepted by the themed dialog header. */
export type DialogHeaderProps = ComponentPropsWithoutRef<'div'>;

/** Props accepted by the themed dialog footer. */
export type DialogFooterProps = ComponentPropsWithoutRef<'div'>;

/** Props accepted by the themed dialog title. */
export type DialogTitleProps = DialogTitleBaseProps;

/** Props accepted by the themed dialog description. */
export type DialogDescriptionProps = DialogDescriptionBaseProps;
