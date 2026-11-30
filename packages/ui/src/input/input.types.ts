import type { ComponentPropsWithoutRef } from 'react';

/** Native input props accepted by the unstyled primitive. */
export type InputBaseProps = ComponentPropsWithoutRef<'input'>;

/** Props accepted by the styled input; currently identical to the native props. */
export type InputProps = InputBaseProps;
