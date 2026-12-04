import { forwardRef, type KeyboardEvent } from 'react';
import { useTabsContext } from './tabs.context';
import type { TabListProps } from './tabs.types';

/**
 * Render the tab list and handle its roving keyboard navigation.
 *
 * Arrow keys wrap around the enabled tabs, while Home and End jump to the
 * first and last enabled tab. Focus and selection move together.
 *
 * @returns The `tablist` container.
 */
export const TabList = forwardRef<HTMLDivElement, TabListProps>(
  function TabList(
    { children, onKeyDown, ...props },
    ref,
  ): import('react').JSX.Element {
    useTabsContext();

    /** Move focus and selection between enabled tabs using the standard keys. */
    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;

      const tabs = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]:not(:disabled)',
        ),
      );
      if (tabs.length === 0) return;

      const currentIndex = tabs.findIndex(
        (tab) => tab === document.activeElement,
      );
      let nextIndex: number;
      switch (event.key) {
        case 'ArrowRight':
          nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % tabs.length;
          break;
        case 'ArrowLeft':
          nextIndex =
            currentIndex < 0
              ? tabs.length - 1
              : (currentIndex - 1 + tabs.length) % tabs.length;
          break;
        case 'Home':
          nextIndex = 0;
          break;
        case 'End':
          nextIndex = tabs.length - 1;
          break;
        default:
          return;
      }

      event.preventDefault();
      const nextTab = tabs[nextIndex];
      if (!nextTab) return;
      nextTab.focus();
      nextTab.click();
    }

    return (
      <div ref={ref} role="tablist" onKeyDown={handleKeyDown} {...props}>
        {children}
      </div>
    );
  },
);

TabList.displayName = 'TabList';
