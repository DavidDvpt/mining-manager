import type { ComponentProps, Ref } from 'react';
import { useCallback, useRef } from 'react';
import { cn } from '../../../lib/utils/styles';
import styles from './input.module.scss';

/** Render the base input control used by form-specific field components. */
export function Input({
  className,
  onFocus,
  ...props
}: ComponentProps<'input'>): import('react').JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null);
  const setInputRef = useCallback((node: HTMLInputElement | null): void => {
    inputRef.current = node;
    if (node?.matches(':focus') && !node.disabled) {
      node.select();
    }
  }, []);

  return (
    <input
      className={cn(styles.input, className)}
      {...props}
      ref={(node): void => {
        setInputRef(node);
        const ref = props.ref as Ref<HTMLInputElement> | undefined;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }}
      onFocus={(event) => {
        onFocus?.(event);
        if (!event.currentTarget.disabled) {
          event.currentTarget.select();
        }
      }}
    />
  );
}
