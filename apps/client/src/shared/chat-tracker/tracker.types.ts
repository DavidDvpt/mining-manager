import type {
  BrowserChatLogHandle,
  ChatEvent,
  ChatParserConfig,
} from '@em-app/workers';
import type { TranslationKey } from '@/i18n/types';

export type TrackerFile = BrowserChatLogHandle & { readonly name: string };
export type TrackerFormValues = { avatarName: string; consent: boolean };
export type TrackerStatus =
  'inactive' | 'starting' | 'running' | 'reconnect' | 'read-error';
export type TrackerState = { status: TrackerStatus; message?: TranslationKey };

export type ChatTrackerProps = {
  /** Enable selected parser categories when each reader starts. */
  categories: Partial<ChatParserConfig>;
  onEvent: (event: ChatEvent) => void;
  requested?: boolean;
  onRequestHandled?: () => void;
  toggleRequested?: boolean;
  onToggleHandled?: () => void;
  onRunningChange?: (running: boolean) => void;
};
