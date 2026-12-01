import type * as LabelPrimitive from '@radix-ui/react-label';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

/** Props accepted by the unstyled Radix label primitive. */
export type LabelBaseProps = ComponentPropsWithoutRef<typeof LabelPrimitive.Root>;

/**
 * Props accepted by the themed label.
 * The optional slots are rendered next to the label element so interactive
 * content never triggers the focus of the labelled control.
 */
export type LabelProps = LabelBaseProps & {
  start?: ReactNode;
  end?: ReactNode;
  top?: ReactNode;
  bottom?: ReactNode;
  required?: boolean;
  labelClassName?: string;
};
