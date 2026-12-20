import type { TrackerFile } from '../chatTracker.types';

type FileView = Awaited<ReturnType<TrackerFile['getFile']>>;

/** Freeze the bytes as one File view; jsdom's File cannot read its contents. */
function snapshot(bytes: Uint8Array, lastModified: number): FileView {
  return {
    size: bytes.length,
    lastModified,
    slice: (start?: number, end?: number) =>
      ({
        arrayBuffer: async () => bytes.slice(start, end).buffer,
      }) as Blob,
  };
}

/**
 * Test double for a user-selected chat.log handle. Each read returns a fresh
 * file view holding everything appended so far, as the browser does.
 */
export function fakeChatLog(initial = '', name = 'chat.log') {
  let content = initial;
  let lastModified = 1;
  let permission: PermissionState = 'granted';
  let grantOnRequest: PermissionState = 'granted';

  const handle: TrackerFile = {
    name,
    queryPermission: async () => permission,
    requestPermission: async () => {
      permission = grantOnRequest;
      return permission;
    },
    getFile: async () =>
      snapshot(new TextEncoder().encode(content), lastModified),
  };

  return {
    handle,
    /** Append complete lines, as the game writes them. */
    append(...lines: string[]) {
      content += lines.map((line) => `${line}\n`).join('');
      lastModified++;
    },
    /** Change the permission the browser reports for this handle. */
    setPermission(state: PermissionState) {
      permission = state;
    },
    /** Choose what the browser answers when the user is asked again. */
    answerRequestWith(state: PermissionState) {
      grantOnRequest = state;
    },
  };
}

/** Format a line the way Entropia Universe writes it to chat.log. */
export function systemLine(message: string, time = '03:04:05'): string {
  return `2025-01-02 ${time} [System] [] ${message}`;
}
