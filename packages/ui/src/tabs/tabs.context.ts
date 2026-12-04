import { createContext, useContext } from 'react';

/** Value shared by every tab part so they agree on the active tab and ids. */
export type TabsContextValue = {
  value: string | undefined;
  setValue: (value: string) => void;
  getTabId: (value: string) => string;
  getPanelId: (value: string) => string;
};

export const TabsContext = createContext<TabsContextValue | null>(null);

/**
 * Read the tabs context.
 *
 * Throws when a tab part is rendered outside `<Tabs>` so misuse fails fast
 * instead of silently rendering inaccessible markup.
 *
 * @returns The active value, selector and id helpers.
 */
export function useTabsContext(): TabsContextValue {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error('Tabs parts must be rendered inside <Tabs>.');
  }
  return context;
}
