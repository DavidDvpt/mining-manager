import { Slot } from '@radix-ui/react-slot';
import type { ElementType } from 'react';
import { forwardRef } from 'react';
import type { ButtonBaseProps } from './button.types';

/**
 * Render the unstyled button primitive.
 * Renders a native button by default, or delegates to the Radix Slot when
 * `asChild` is set. No styling or extra behavior is applied.
 *
 * @returns The forwarded button or slot element.
 */
export const ButtonBase = forwardRef<HTMLButtonElement, ButtonBaseProps>(
  ({ asChild = false, ...props }, ref): import('react').JSX.Element => {
    const Component = (asChild ? Slot : 'button') as ElementType;

    return <Component ref={ref} {...props} />;
  },
);

ButtonBase.displayName = 'ButtonBase';
