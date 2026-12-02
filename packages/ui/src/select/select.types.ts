import type * as SelectPrimitive from '@radix-ui/react-select';
import type { ComponentPropsWithoutRef } from 'react';

/** Props accepted by the unstyled Radix select root. */
export type SelectBaseProps = ComponentPropsWithoutRef<
  typeof SelectPrimitive.Root
>;

/** Props accepted by the unstyled selected-value slot. */
export type SelectValueBaseProps = ComponentPropsWithoutRef<
  typeof SelectPrimitive.Value
>;

/** Props accepted by the unstyled select trigger. */
export type SelectTriggerBaseProps = ComponentPropsWithoutRef<
  typeof SelectPrimitive.Trigger
>;

/** Props accepted by the unstyled portalled select content. */
export type SelectContentBaseProps = ComponentPropsWithoutRef<
  typeof SelectPrimitive.Content
>;

/** Props accepted by the unstyled select option. */
export type SelectItemBaseProps = ComponentPropsWithoutRef<
  typeof SelectPrimitive.Item
>;

/** Props accepted by the themed select root; visual states live on its parts. */
export type SelectProps = SelectBaseProps;

/** Props accepted by the themed selected-value slot. */
export type SelectValueProps = SelectValueBaseProps;

/** Props accepted by the themed select trigger. */
export type SelectTriggerProps = SelectTriggerBaseProps;

/** Props accepted by the themed select content. */
export type SelectContentProps = SelectContentBaseProps;

/** Props accepted by the themed option, including the rich-content layout flag. */
export type SelectItemProps = SelectItemBaseProps & {
  rich?: boolean;
};
