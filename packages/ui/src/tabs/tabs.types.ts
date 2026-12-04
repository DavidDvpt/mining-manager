import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  PropsWithChildren,
} from 'react';

/** Props for the tabs provider that owns the active value and shared ids. */
export type TabsProps = PropsWithChildren<{
  /** Controlled active tab value; when provided the provider does not own it. */
  value?: string;
  /** Initial active tab value used when the provider is uncontrolled. */
  defaultValue?: string;
  /** Called with the next value whenever a tab is selected. */
  onValueChange?: (value: string) => void;
}>;

/** Props for the tab list container. */
export type TabListProps = HTMLAttributes<HTMLDivElement>;

/** Props for a single tab button linked to its content panel by `value`. */
export type TabProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'value'
> & {
  /** Identifier shared with the matching `TabContent`. */
  value: string;
  /** Class added to `className` while this tab is active. */
  selectedClassName?: string;
};

/** Props for a tab content panel linked to its tab by `value`. */
export type TabContentProps = HTMLAttributes<HTMLDivElement> & {
  /** Identifier shared with the matching `Tab`. */
  value: string;
  /** Keep the panel mounted with `hidden` while its tab is inactive. */
  keepMounted?: boolean;
};
