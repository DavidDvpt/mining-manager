import type { BrowserChatLogHandle } from '@em-app/workers';
import type { TranslationKey } from '@/i18n/types';

export type TrackerFile = BrowserChatLogHandle & { readonly name: string };
export type TrackerFormValues = { avatarName: string; consent: boolean };
export type TrackerStatus =
  'inactive' | 'starting' | 'running' | 'reconnect' | 'read-error';
export type TrackerState = { status: TrackerStatus; message?: TranslationKey };
