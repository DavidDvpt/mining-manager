import { forwardRef } from 'react';
import type { InputBaseProps } from './input.types';

/**
 * Render the unstyled native input used as the primitive for themed inputs.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded native input element.
 */
export const InputBase = forwardRef<HTMLInputElement, InputBaseProps>(
  (props, ref): import('react').JSX.Element => <input ref={ref} {...props} />,
);

InputBase.displayName = 'InputBase';
