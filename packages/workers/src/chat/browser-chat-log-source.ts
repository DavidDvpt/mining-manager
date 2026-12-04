import type { ChatLogSource } from './chat-log-source.ts';

/** Read-only portion of a local handle returned by showOpenFilePicker. */
export interface BrowserChatLogHandle {
  queryPermission(options: { mode: 'read' }): Promise<PermissionState>;
  getFile(): Promise<Pick<File, 'size' | 'lastModified' | 'slice'>>;
}

/** Check for the native local-file picker in a secure context without prompting. */
export function canPickBrowserChatLog(
  context: { readonly isSecureContext: boolean; readonly showOpenFilePicker?: unknown } = globalThis,
): boolean {
  return context.isSecureContext === true && typeof context.showOpenFilePicker === 'function';
}

/**
 * Adapt a local handle chosen by the user. Get a fresh File per poll and read only
 * requested ranges. The adapter neither prompts for permission nor retains data on disk.
 */
export function createBrowserChatLogSource(handle: BrowserChatLogHandle): ChatLogSource {
  return {
    /** Treat pending and denied permission as unavailable. */
    async hasReadPermission() {
      return (await handle.queryPermission({ mode: 'read' })) === 'granted';
    },
    /** Capture current metadata and bind subsequent byte reads to this File. */
    async getSnapshot() {
      const file = await handle.getFile();
      return {
        size: file.size,
        lastModified: file.lastModified,
        /** Convert the requested slice to bytes without reading the full File. */
        async read(start, end) {
          return new Uint8Array(await file.slice(start, end).arrayBuffer());
        },
      };
    },
  };
}
