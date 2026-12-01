import { clsx } from 'clsx';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Input } from '../input/Input';
import styles from './password-input.module.scss';
import type { PasswordInputProps } from './password-input.types';

/**
 * Render a password field with an eye button that toggles the text visibility.
 * The visibility state is controlled when `visible` is provided, otherwise it
 * is managed internally. The caller supplies the localized ARIA labels.
 *
 * @returns The password input group.
 */
export function PasswordInput({
  showPasswordLabel,
  hidePasswordLabel,
  visible,
  defaultVisible = false,
  onVisibleChange,
  className,
  disabled,
  ...props
}: PasswordInputProps): import('react').JSX.Element {
  const [internalVisible, setInternalVisible] = useState(defaultVisible);
  const isVisible = visible ?? internalVisible;

  /** Flip the visibility state and notify the caller when controlled. */
  const toggleVisibility = (): void => {
    const nextVisible = !isVisible;
    if (visible === undefined) {
      setInternalVisible(nextVisible);
    }
    onVisibleChange?.(nextVisible);
  };

  return (
    <div className={styles.root}>
      <Input
        {...props}
        type={isVisible ? 'text' : 'password'}
        disabled={disabled}
        className={clsx(styles.input, className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={styles.toggle}
        disabled={disabled}
        aria-label={isVisible ? hidePasswordLabel : showPasswordLabel}
        aria-pressed={isVisible}
        onClick={toggleVisibility}
      >
        {isVisible ? (
          <EyeOff size={16} aria-hidden="true" className={styles.icon} />
        ) : (
          <Eye size={16} aria-hidden="true" className={styles.icon} />
        )}
      </Button>
    </div>
  );
}
