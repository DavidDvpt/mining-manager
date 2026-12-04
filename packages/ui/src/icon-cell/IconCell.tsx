import { clsx } from 'clsx';
import type { MouseEvent } from 'react';
import { Button } from '../button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../tooltip';
import styles from './icon-cell.module.scss';
import type { IconCellProps } from './icon-cell.types';

/**
 * Render a generic icon-only action cell.
 *
 * The button stays in the layout when `visible` is false so table columns keep
 * their width. Clicks never bubble to the surrounding row.
 *
 * @returns The icon button, optionally wrapped in a tooltip.
 */
export function IconCell({
  icon,
  label,
  tooltip,
  variant = 'primary',
  disabled = false,
  visible = true,
  className,
  onClick,
}: IconCellProps): import('react').JSX.Element {
  const button = (
    <Button
      type="button"
      variant={variant}
      size="small"
      icon={icon}
      iconOnly
      disabled={disabled}
      aria-label={label}
      aria-hidden={visible ? undefined : true}
      tabIndex={visible ? undefined : -1}
      className={clsx(className, !visible && styles.hidden)}
      onClick={(event: MouseEvent<HTMLButtonElement>): void => {
        event.stopPropagation();
        if (visible) onClick?.();
      }}
    />
  );

  return tooltip && visible ? (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  ) : (
    button
  );
}

export default IconCell;
