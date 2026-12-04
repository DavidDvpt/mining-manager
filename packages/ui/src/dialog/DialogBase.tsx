import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import type {
  DialogCloseBaseProps,
  DialogContentBaseProps,
  DialogDescriptionBaseProps,
  DialogOverlayBaseProps,
  DialogTitleBaseProps,
  DialogTriggerBaseProps,
} from './dialog.types';

/** Render the unstyled Radix dialog root. */
export const DialogBase = DialogPrimitive.Root;

/** Render the unstyled Radix dialog portal. */
export const DialogPortalBase = DialogPrimitive.Portal;

/**
 * Render the unstyled Radix dialog trigger.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix dialog trigger.
 */
export const DialogTriggerBase = forwardRef<
  ComponentRef<typeof DialogPrimitive.Trigger>,
  DialogTriggerBaseProps
>((props, ref): import('react').JSX.Element => (
  <DialogPrimitive.Trigger ref={ref} {...props} />
));

DialogTriggerBase.displayName = 'DialogTriggerBase';

/**
 * Render the unstyled Radix dialog close control.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix dialog close control.
 */
export const DialogCloseBase = forwardRef<
  ComponentRef<typeof DialogPrimitive.Close>,
  DialogCloseBaseProps
>((props, ref): import('react').JSX.Element => (
  <DialogPrimitive.Close ref={ref} {...props} />
));

DialogCloseBase.displayName = 'DialogCloseBase';

/**
 * Render the unstyled Radix dialog overlay.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix dialog overlay.
 */
export const DialogOverlayBase = forwardRef<
  ComponentRef<typeof DialogPrimitive.Overlay>,
  DialogOverlayBaseProps
>((props, ref): import('react').JSX.Element => (
  <DialogPrimitive.Overlay ref={ref} {...props} />
));

DialogOverlayBase.displayName = 'DialogOverlayBase';

/**
 * Render the unstyled Radix dialog content.
 * Props and refs are forwarded unchanged; portal and overlay composition are
 * left to the themed dialog.
 *
 * @returns The forwarded Radix dialog content.
 */
export const DialogContentBase = forwardRef<
  ComponentRef<typeof DialogPrimitive.Content>,
  DialogContentBaseProps
>((props, ref): import('react').JSX.Element => (
  <DialogPrimitive.Content ref={ref} {...props} />
));

DialogContentBase.displayName = 'DialogContentBase';

/**
 * Render the unstyled Radix dialog title.
 * Props and refs are forwarded unchanged; no styling is applied.
 *
 * @returns The forwarded Radix dialog title.
 */
export const DialogTitleBase = forwardRef<
  ComponentRef<typeof DialogPrimitive.Title>,
  DialogTitleBaseProps
>((props, ref): import('react').JSX.Element => (
  <DialogPrimitive.Title ref={ref} {...props} />
));

DialogTitleBase.displayName = 'DialogTitleBase';

/**
 * Render the unstyled Radix dialog description.
 * Props and refs are forwarded unchanged; no styling is applied.
 *
 * @returns The forwarded Radix dialog description.
 */
export const DialogDescriptionBase = forwardRef<
  ComponentRef<typeof DialogPrimitive.Description>,
  DialogDescriptionBaseProps
>((props, ref): import('react').JSX.Element => (
  <DialogPrimitive.Description ref={ref} {...props} />
));

DialogDescriptionBase.displayName = 'DialogDescriptionBase';
