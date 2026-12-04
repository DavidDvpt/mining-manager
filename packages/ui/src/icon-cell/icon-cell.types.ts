import type { ButtonProps } from '../button';
import type { ReactNode } from 'react';

/** Props accepted by the generic icon-only cell button. */
export type IconCellProps = {
  icon: ReactNode;
  label: string;
  tooltip?: ReactNode;
  variant?: ButtonProps['variant'];
  disabled?: boolean;
  visible?: boolean;
  className?: string;
  onClick?: () => void;
};
