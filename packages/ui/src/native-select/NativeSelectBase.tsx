import { forwardRef } from 'react';
import type { NativeSelectBaseProps } from './native-select.types';

/**
 * Render the unstyled native select used as the primitive for themed selects.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded native select element.
 */
export const NativeSelectBase = forwardRef<
  HTMLSelectElement,
  NativeSelectBaseProps
>((props, ref): import('react').JSX.Element => <select ref={ref} {...props} />);

NativeSelectBase.displayName = 'NativeSelectBase';
