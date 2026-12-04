import { forwardRef } from 'react';
import { useTabsContext } from './tabs.context';
import type { TabContentProps } from './tabs.types';

/**
 * Render the panel linked to a tab.
 *
 * Inactive panels are unmounted unless `keepMounted` is set, in which case they
 * stay in the DOM with `hidden`. The panel exposes the matching tab id through
 * `aria-labelledby` and is focusable.
 *
 * @returns The `tabpanel`, or `null` while its tab is inactive and unmounted.
 */
export const TabContent = forwardRef<HTMLDivElement, TabContentProps>(
  function TabContent(
    { value, keepMounted = false, hidden, ...props },
    ref,
  ): import('react').JSX.Element | null {
    const { value: activeValue, getTabId, getPanelId } = useTabsContext();
    const selected = activeValue === value;

    if (!selected && !keepMounted) return null;

    return (
      <div
        ref={ref}
        {...props}
        id={getPanelId(value)}
        role="tabpanel"
        aria-labelledby={getTabId(value)}
        tabIndex={0}
        data-state={selected ? 'active' : 'inactive'}
        hidden={!selected || hidden}
      />
    );
  },
);

TabContent.displayName = 'TabContent';
