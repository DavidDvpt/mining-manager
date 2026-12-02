import * as SelectPrimitive from '@radix-ui/react-select';
import type { ComponentRef } from 'react';
import { forwardRef } from 'react';
import type {
  SelectContentBaseProps,
  SelectItemBaseProps,
  SelectTriggerBaseProps,
} from './select.types';

/** Render the unstyled Radix select root used as the primitive for themed selects. */
export const SelectBase = SelectPrimitive.Root;

/** Render the unstyled Radix slot that displays the current selection. */
export const SelectValueBase = SelectPrimitive.Value;

/**
 * Render the unstyled Radix trigger.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix trigger.
 */
export const SelectTriggerBase = forwardRef<
  ComponentRef<typeof SelectPrimitive.Trigger>,
  SelectTriggerBaseProps
>((props, ref): import('react').JSX.Element => (
  <SelectPrimitive.Trigger ref={ref} {...props} />
));

SelectTriggerBase.displayName = 'SelectTriggerBase';

/**
 * Render the unstyled portalled Radix content surface.
 * The portal is always rendered; content positioning and children are left to
 * the caller. Props and refs are forwarded unchanged.
 *
 * @returns The portalled Radix content element.
 */
export const SelectContentBase = forwardRef<
  ComponentRef<typeof SelectPrimitive.Content>,
  SelectContentBaseProps
>((props, ref): import('react').JSX.Element => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content ref={ref} {...props} />
  </SelectPrimitive.Portal>
));

SelectContentBase.displayName = 'SelectContentBase';

/**
 * Render the unstyled Radix option.
 * Props and refs are forwarded unchanged; no styling or extra behavior is applied.
 *
 * @returns The forwarded Radix item.
 */
export const SelectItemBase = forwardRef<
  ComponentRef<typeof SelectPrimitive.Item>,
  SelectItemBaseProps
>((props, ref): import('react').JSX.Element => (
  <SelectPrimitive.Item ref={ref} {...props} />
));

SelectItemBase.displayName = 'SelectItemBase';
