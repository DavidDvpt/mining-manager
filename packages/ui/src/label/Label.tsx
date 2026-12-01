import { clsx } from 'clsx';
import { LabelBase } from './LabelBase';
import styles from './label.module.scss';
import type { LabelProps } from './label.types';

/**
 * Render a themed label with optional content around it.
 * `start` and `end` are rendered beside the label, while `top` and `bottom` are
 * stacked above and below. Only the central label element is linked to the
 * control through `htmlFor`.
 *
 * @returns The label group.
 */
export function Label({
  start,
  end,
  top,
  bottom,
  required = false,
  className,
  labelClassName,
  children,
  ...props
}: LabelProps): import('react').JSX.Element {
  return (
    <div className={clsx(styles.group, className)}>
      {top ? <div className={styles.top}>{top}</div> : null}
      <div className={styles.row}>
        {start ? <span className={styles.start}>{start}</span> : null}
        <LabelBase className={clsx(styles.label, labelClassName)} {...props}>
          {children}
          {required ? (
            <span className={styles.required} aria-hidden="true">
              *
            </span>
          ) : null}
        </LabelBase>
        {end ? <span className={styles.end}>{end}</span> : null}
      </div>
      {bottom ? <div className={styles.bottom}>{bottom}</div> : null}
    </div>
  );
}
