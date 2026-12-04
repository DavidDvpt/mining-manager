import { canPickBrowserChatLog, type ChatLogReaderError } from '@em-app/workers';
import type { TrackerFile, TrackerState } from '@/shared/types/tracker';

type TrackerWindow = Window & {
  showOpenFilePicker?: (options: { multiple: false }) => Promise<TrackerFile[]>;
};

/** Identify the Windows prerequisite and detect the local picker without prompting. */
export function getTrackerFileAvailability() {
  if (!/^Win/.test(window.navigator.platform)) return 'windows-required';
  if (!window.isSecureContext) return 'secure-context-required';
  return canPickBrowserChatLog() ? 'available' : 'picker-unavailable';
}

/** Open the native picker during a user gesture and return the selected handle. */
export async function pickTrackerFile(): Promise<TrackerFile | undefined> {
  const files = await (window as TrackerWindow).showOpenFilePicker?.({
    multiple: false,
  });
  return files?.[0];
}

export const trackerAvailabilityMessage = {
  'windows-required': 'TRACKER.WINDOWS_REQUIRED',
  'secure-context-required': 'TRACKER.SECURE_CONTEXT_REQUIRED',
  'picker-unavailable': 'TRACKER.PICKER_UNAVAILABLE',
} as const;

/** Map reader failures to a recovery state without exposing file or chat data. */
export function readerFailure(error: ChatLogReaderError): TrackerState {
  if (error.code === 'permission-required')
    return { status: 'reconnect', message: 'TRACKER.PERMISSION_REQUIRED' };
  if (error.code === 'file-unavailable')
    return { status: 'reconnect', message: 'TRACKER.RECONNECT_REQUIRED' };
  return { status: 'read-error', message: 'TRACKER.RESTART_REQUIRED' };
}
