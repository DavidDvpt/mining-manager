import type { ChatLogReaderError } from '@em-app/workers';
import type {
  TrackerAvailability,
  TrackerFile,
  TrackerState,
} from './chatTracker.types';

type PickerWindow = Window & {
  showOpenFilePicker?: (options: { multiple: false }) => Promise<TrackerFile[]>;
};

export const availabilityMessage = {
  'secure-context-required': 'TRACKER.SECURE_CONTEXT_REQUIRED',
  'picker-unavailable': 'TRACKER.PICKER_UNAVAILABLE',
} as const;

/** Detect whether this browser can open the native file picker. */
export function getTrackerAvailability(): TrackerAvailability {
  if (!window.isSecureContext) return 'secure-context-required';
  return typeof (window as PickerWindow).showOpenFilePicker === 'function'
    ? 'available'
    : 'picker-unavailable';
}

/** Open the native picker during a user gesture; resolve undefined when cancelled. */
export async function pickTrackerFile(): Promise<TrackerFile | undefined> {
  try {
    const files = await (window as PickerWindow).showOpenFilePicker?.({
      multiple: false,
    });
    return files?.[0];
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    throw error;
  }
}

/** Accept only the game's chat log, whatever the case of its name. */
export function isChatLog(file: TrackerFile): boolean {
  return file.name.toLowerCase() === 'chat.log';
}

/** Ask the browser again for read access; must run within a user gesture. */
export async function requestReadPermission(file: TrackerFile): Promise<boolean> {
  if (!file.requestPermission) return false;
  try {
    return (await file.requestPermission({ mode: 'read' })) === 'granted';
  } catch {
    return false;
  }
}

/** Map reader failures to a recovery state without exposing file or chat data. */
export function readerFailure(error: ChatLogReaderError): TrackerState {
  if (error.code === 'permission-required')
    return { status: 'permission-required', message: 'TRACKER.PERMISSION_REQUIRED' };
  if (error.code === 'file-unavailable')
    return { status: 'read-error', message: 'TRACKER.RECONNECT_REQUIRED' };
  return { status: 'read-error', message: 'TRACKER.RESTART_REQUIRED' };
}
