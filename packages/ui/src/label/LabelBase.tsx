import * as LabelPrimitive from '@radix-ui/react-label';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import type { LabelBaseProps } from './label.types';

/**
 * Render the unstyled Radix label primitive.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix label root.
 */
export const LabelBase = forwardRef<
  ComponentRef<typeof LabelPrimitive.Root>,
  LabelBaseProps
>((props, ref): import('react').JSX.Element => (
  <LabelPrimitive.Root ref={ref} {...props} />
));

LabelBase.displayName = 'LabelBase';
