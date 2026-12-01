import type { ComponentPropsWithoutRef } from 'react';

/** Native input props accepted by the unstyled primitive. */
export type InputBaseProps = ComponentPropsWithoutRef<'input'>;

/** Props accepted by the styled input, including its visual validation state. */
export type InputProps = InputBaseProps & {
  invalid?: boolean;
};
