import type { InputProps } from '../input/input.types';

/**
 * Props accepted by the password input.
 * Visibility can be controlled by the caller or managed internally, and the
 * accessible labels are provided by the application so the component stays
 * independent from any translation layer.
 */
export type PasswordInputProps = Omit<InputProps, 'type'> & {
  showPasswordLabel: string;
  hidePasswordLabel: string;
  visible?: boolean;
  defaultVisible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
};
