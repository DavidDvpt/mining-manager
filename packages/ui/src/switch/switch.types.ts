import type * as SwitchPrimitive from '@radix-ui/react-switch';
import type { ComponentPropsWithoutRef } from 'react';

/** Props accepted by the unstyled Radix switch root. */
export type SwitchBaseProps = ComponentPropsWithoutRef<
  typeof SwitchPrimitive.Root
>;

/** Props accepted by the unstyled Radix switch thumb. */
export type SwitchThumbBaseProps = ComponentPropsWithoutRef<
  typeof SwitchPrimitive.Thumb
>;

/** Props accepted by the themed switch; native switch props are forwarded unchanged. */
export type SwitchProps = SwitchBaseProps;
