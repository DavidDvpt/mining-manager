import { cva } from 'class-variance-authority';
import styles from './button.module.scss';

/** Define the supported button visual and sizing variants. */
export const buttonVariants = cva(styles.button, {
  variants: {
    variant: {
      primary: styles.primary,
      ternary: styles.ternary,
      ghost: styles.ghost,
      topbar: styles.topbar,
      'sidebar-default': styles.sidebarDefault,
      'sidebar-active': styles.sidebarActive,
    },
    size: {
      default: styles.default,
      small: styles.small,
      icon: styles.iconSize,
    },
  },
  defaultVariants: {
    variant: 'primary',
    size: 'default',
  },
});
