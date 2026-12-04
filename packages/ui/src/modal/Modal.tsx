import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../dialog';
import type { ModalProps } from './modal.types';

/**
 * Provide the shared controlled modal shell used by forms, confirmations and
 * content panels. Dismissal through the overlay or Escape can be disabled while
 * preserving the title, description and caller-provided surface classes.
 *
 * @returns The controlled dialog shell.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  noClose = false,
  closeLabel,
  className,
  children,
}: ModalProps): import('react').JSX.Element {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={className}
        closeLabel={closeLabel}
        onInteractOutside={(event): void => {
          if (noClose) event.preventDefault();
        }}
        onEscapeKeyDown={(event): void => {
          if (noClose) event.preventDefault();
        }}
      >
        {title || description ? (
          <DialogHeader>
            {title ? <DialogTitle>{title}</DialogTitle> : null}
            {description ? (
              <DialogDescription>{description}</DialogDescription>
            ) : null}
          </DialogHeader>
        ) : null}

        {children}
      </DialogContent>
    </Dialog>
  );
}

export default Modal;
