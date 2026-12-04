import type { PropsWithChildren, ReactNode } from 'react';

/** Props accepted by the generic {@link Modal} wrapper. */
export type ModalProps = PropsWithChildren<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  noClose?: boolean;
  closeLabel?: string;
  className?: string;
}>;
