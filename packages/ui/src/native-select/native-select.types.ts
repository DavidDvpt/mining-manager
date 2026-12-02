import type { ComponentPropsWithoutRef } from 'react';

/** Native select props accepted by the unstyled primitive. */
export type NativeSelectBaseProps = ComponentPropsWithoutRef<'select'>;

/** Props accepted by the themed native select, including its visual validation state. */
export type NativeSelectProps = NativeSelectBaseProps & {
  invalid?: boolean;
};
