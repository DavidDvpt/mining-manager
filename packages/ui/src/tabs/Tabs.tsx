import { useId, useState } from 'react';
import { TabsContext } from './tabs.context';
import type { TabsProps } from './tabs.types';

/**
 * Provide the active tab to the list, tabs and content panels.
 *
 * Supports both controlled (`value`) and uncontrolled (`defaultValue`) usage.
 * Keeps a single piece of state so tab parts only read the context instead of
 * receiving the active value through props.
 *
 * @returns The context provider wrapping the tab parts.
 */
export function Tabs({
  value,
  defaultValue,
  onValueChange,
  children,
}: TabsProps): import('react').JSX.Element {
  const id = useId();
  const [internalValue, setInternalValue] = useState(defaultValue);
  const activeValue = value ?? internalValue;

  /** Select a tab and notify the caller; controlled values are never written internally. */
  function selectTab(next: string): void {
    if (value === undefined) {
      setInternalValue(next);
    }
    onValueChange?.(next);
  }

  return (
    <TabsContext.Provider
      value={{
        value: activeValue,
        setValue: selectTab,
        getTabId: (tabValue): string =>
          `${id}-tab-${encodeURIComponent(tabValue)}`,
        getPanelId: (tabValue): string =>
          `${id}-panel-${encodeURIComponent(tabValue)}`,
      }}
    >
      {children}
    </TabsContext.Provider>
  );
}

export default Tabs;
