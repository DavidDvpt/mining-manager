import * as SwitchPrimitive from '@radix-ui/react-switch';
import { clsx } from 'clsx';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import { SwitchBase, SwitchThumbBase } from './SwitchBase';
import styles from './switch.module.scss';
import type { SwitchProps } from './switch.types';

/**
 * Render a themed accessible switch built on the unstyled Radix primitives.
 * The shared switch styling is merged with caller classes and the thumb is
 * rendered with the shared thumb class. Props and refs are forwarded unchanged.
 *
 * @returns The styled Radix switch.
 */
export const Switch = forwardRef<
  ComponentRef<typeof SwitchPrimitive.Root>,
  SwitchProps
>(({ className, ...props }, ref): import('react').JSX.Element => (
  <SwitchBase
    ref={ref}
    className={clsx(styles.switch, className)}
    {...props}
  >
    <SwitchThumbBase className={styles.thumb} />
  </SwitchBase>
));

Switch.displayName = 'Switch';
