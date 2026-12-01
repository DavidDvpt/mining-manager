import type { VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { buttonVariants } from './button.variants';

/** Props accepted by the unstyled button primitive. */
export type ButtonBaseProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
};

/** Props accepted by the styled button, including visual variants and icon layout. */
export type ButtonProps = ButtonBaseProps &
  VariantProps<typeof buttonVariants> & {
    icon?: ReactNode;
    iconClassName?: string;
    iconOnly?: boolean;
    iconPosition?: 'start' | 'end';
  };
