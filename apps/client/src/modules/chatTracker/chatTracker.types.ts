import type { ReactNode } from 'react';
import type {
  BrowserChatLogHandle,
  ChatEvent,
  ChatParserConfig,
} from '@em-app/workers';
import type { TranslationKey } from '@/i18n/types';

/** Local handle returned by the native picker; it may re-request read access. */
export type TrackerFile = BrowserChatLogHandle & {
  readonly name: string;
  requestPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
};

/** Browser-only preferences: the remembered handle and whether tracking is on. */
export type TrackerPreferences = { file: TrackerFile; enabled: boolean };

export type TrackerAvailability =
  | 'available'
  | 'secure-context-required'
  | 'picker-unavailable';

export type TrackerStatus =
  | 'unavailable'
  | 'inactive'
  | 'starting'
  | 'running'
  | 'permission-required'
  | 'read-error';

export type TrackerState = { status: TrackerStatus; message: TranslationKey };

export type ChatTrackerProviderProps = {
  /** Parser categories enabled for this consumer, read when a reader starts. */
  categories: Partial<ChatParserConfig>;
  /** Receives each parsed event, in file order. */
  onEvent: (event: ChatEvent) => void;
  children?: ReactNode;
};

/** Tracker state and commands available to any part of the app. */
export type ChatTrackerValue = TrackerState & {
  availability: TrackerAvailability;
  hasFile: boolean;
  pending: boolean;
  start: () => void;
  stop: () => void;
  resume: () => void;
  openSettings: () => void;
  openHelp: () => void;
};
