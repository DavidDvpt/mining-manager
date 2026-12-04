import type { ComponentProps } from 'react';
import { Button } from '@em-app/ui';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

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
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={disabled ? 0 : undefined}>
          <Button {...props} type={type} disabled={disabled} iconOnly />
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
}
