import * as SwitchPrimitive from '@radix-ui/react-switch';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import type { SwitchBaseProps, SwitchThumbBaseProps } from './switch.types';

/**
 * Render the unstyled Radix switch root used as the primitive for themed switches.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix switch root.
 */
export const SwitchBase = forwardRef<
  ComponentRef<typeof SwitchPrimitive.Root>,
  SwitchBaseProps
>((props, ref): import('react').JSX.Element => (
  <SwitchPrimitive.Root ref={ref} {...props} />
));

SwitchBase.displayName = 'SwitchBase';

/**
 * Render the unstyled Radix thumb.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix thumb.
 */
export const SwitchThumbBase = forwardRef<
  ComponentRef<typeof SwitchPrimitive.Thumb>,
  SwitchThumbBaseProps
>((props, ref): import('react').JSX.Element => (
  <SwitchPrimitive.Thumb ref={ref} {...props} />
));

SwitchThumbBase.displayName = 'SwitchThumbBase';
