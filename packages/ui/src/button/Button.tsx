import { clsx } from 'clsx';
import { Slottable } from '@radix-ui/react-slot';
import { ButtonBase } from './ButtonBase';
import { buttonVariants } from './button.variants';
import styles from './button.module.scss';
import type { ButtonProps } from './button.types';

/**
 * Render a themed button built on top of the unstyled ButtonBase primitive.
 * Applies the requested visual and size variants plus an optional leading,
 * trailing, or icon-only content slot.
 *
 * @returns The styled button element.
 */
export function Button({
  className,
  variant,
  size,
  asChild,
  icon,
  iconClassName,
  iconOnly = false,
  iconPosition = 'start',
  children,
  ...props
}: ButtonProps): import('react').JSX.Element {
  /** Wrap the optional decorative icon with the spacing and alignment required by the button. */
  const renderIcon = (
    position: 'start' | 'end',
  ): import('react').JSX.Element | null =>
    icon ? (
      <span
        className={clsx(styles.icon, iconClassName)}
        data-position={position}
        aria-hidden="true"
      >
        {icon}
      </span>
    ) : null;

  return (
    <ButtonBase
      asChild={asChild}
      className={clsx(
        buttonVariants({ variant, size }),
        iconOnly && styles.iconOnly,
        className,
      )}
      {...props}
    >
      {iconPosition === 'start' ? renderIcon('start') : null}
      <Slottable>{children}</Slottable>
      {iconPosition === 'end' ? renderIcon('end') : null}
    </ButtonBase>
  );
}
