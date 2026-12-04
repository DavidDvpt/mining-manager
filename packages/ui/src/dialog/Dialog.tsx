import * as DialogPrimitive from '@radix-ui/react-dialog';
import { clsx } from 'clsx';
import { X } from 'lucide-react';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import {
  DialogBase,
  DialogCloseBase,
  DialogContentBase,
  DialogDescriptionBase,
  DialogOverlayBase,
  DialogPortalBase,
  DialogTitleBase,
  DialogTriggerBase,
} from './DialogBase';
import styles from './dialog.module.scss';
import type {
  DialogContentProps,
  DialogDescriptionProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogOverlayProps,
  DialogTitleProps,
} from './dialog.types';

/** Render the themed dialog root; visual styling is applied by its parts. */
export const Dialog = DialogBase;

/** Render the themed dialog portal. */
export const DialogPortal = DialogPortalBase;

/** Render the themed dialog trigger; styling is left to callers. */
export const DialogTrigger = DialogTriggerBase;

/** Render the themed dialog close control; styling is left to callers. */
export const DialogClose = DialogCloseBase;

/**
 * Render the themed dialog overlay with the shared backdrop styling.
 * Caller classes are merged with the shared overlay style.
 *
 * @returns The styled Radix overlay.
 */
export const DialogOverlay = forwardRef<
  ComponentRef<typeof DialogPrimitive.Overlay>,
  DialogOverlayProps
>(({ className, ...props }, ref): import('react').JSX.Element => (
  <DialogOverlayBase
    ref={ref}
    className={clsx(styles.overlay, className)}
    {...props}
  />
));

DialogOverlay.displayName = 'DialogOverlay';

/**
 * Render the portalled dialog surface with its overlay and a reusable close
 * affordance. Caller classes are merged with the shared surface style, and
 * remaining Radix content props are forwarded unchanged.
 *
 * @returns The portalled dialog content.
 */
export const DialogContent = forwardRef<
  ComponentRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(
  (
    { className, children, closeLabel = 'Close', ...props },
    ref,
  ): import('react').JSX.Element => (
    <DialogPortalBase>
      <DialogOverlay />
      <DialogContentBase
        ref={ref}
        className={clsx(styles.content, className)}
        {...props}
      >
        {children}
        <DialogCloseBase className={styles.close} aria-label={closeLabel}>
          <X size={22} aria-hidden="true" />
        </DialogCloseBase>
      </DialogContentBase>
    </DialogPortalBase>
  ),
);

DialogContent.displayName = 'DialogContent';

/**
 * Render the semantic heading region of a dialog.
 *
 * @returns The styled dialog header container.
 */
export function DialogHeader({
  className,
  ...props
}: DialogHeaderProps): import('react').JSX.Element {
  return <div className={clsx(styles.header, className)} {...props} />;
}

/**
 * Render the semantic action region of a dialog.
 *
 * @returns The styled dialog footer container.
 */
export function DialogFooter({
  className,
  ...props
}: DialogFooterProps): import('react').JSX.Element {
  return <div className={clsx(styles.footer, className)} {...props} />;
}

/**
 * Render an accessible themed dialog title.
 *
 * @returns The styled Radix dialog title.
 */
export const DialogTitle = forwardRef<
  ComponentRef<typeof DialogPrimitive.Title>,
  DialogTitleProps
>(({ className, ...props }, ref): import('react').JSX.Element => (
  <DialogTitleBase
    ref={ref}
    className={clsx(styles.title, className)}
    {...props}
  />
));

DialogTitle.displayName = 'DialogTitle';

/**
 * Render an accessible themed dialog description.
 *
 * @returns The styled Radix dialog description.
 */
export const DialogDescription = forwardRef<
  ComponentRef<typeof DialogPrimitive.Description>,
  DialogDescriptionProps
>(({ className, ...props }, ref): import('react').JSX.Element => (
  <DialogDescriptionBase
    ref={ref}
    className={clsx(styles.description, className)}
    {...props}
  />
));

DialogDescription.displayName = 'DialogDescription';
