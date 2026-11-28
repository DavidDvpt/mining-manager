import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button/button';
import { Tooltip } from './tooltip';

type IconButtonProps = Omit<
  ComponentProps<typeof Button>,
  'iconOnly' | 'icon' | 'children'
> & {
  icon: NonNullable<ComponentProps<typeof Button>['icon']>;
  tooltip: string;
  'aria-label': string;
};

/** Render an accessible icon-only button with a tooltip, including when disabled. */
export function IconButton({
  tooltip,
  disabled,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <Tooltip content={tooltip}>
      <span tabIndex={disabled ? 0 : undefined}>
        <Button {...props} type={type} disabled={disabled} iconOnly />
      </span>
    </Tooltip>
  );
}
