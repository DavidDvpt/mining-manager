import { clsx } from 'clsx';
import { forwardRef } from 'react';
import { useTabsContext } from './tabs.context';
import type { TabProps } from './tabs.types';

/**
 * Render one tab button linked to its content panel through the tabs context.
 *
 * Once the group has an active value, that tab is the only one reachable with
 * Tab. The button exposes `aria-selected`, `data-state` and the optional
 * `selectedClassName`.
 *
 * @returns The `tab` button.
 */
export const Tab = forwardRef<HTMLButtonElement, TabProps>(function Tab(
  { value, className, selectedClassName, type = 'button', onClick, ...props },
  ref,
): import('react').JSX.Element {
  const {
    value: activeValue,
    setValue,
    getTabId,
    getPanelId,
  } = useTabsContext();
  const selected = activeValue === value;
  // Keep every tab reachable when the group starts without a selected value.
  const focusable = selected || activeValue === undefined;

  return (
    <button
      ref={ref}
      {...props}
      type={type}
      id={getTabId(value)}
      role="tab"
      aria-selected={selected}
      aria-controls={getPanelId(value)}
      tabIndex={focusable ? 0 : -1}
      data-state={selected ? 'active' : 'inactive'}
      className={clsx(className, selected && selectedClassName)}
      onClick={(event): void => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          setValue(value);
        }
      }}
    />
  );
});

Tab.displayName = 'Tab';
