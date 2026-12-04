# Chat log reader

`ChatLogReader` follows a user-selected UTF-8 chat log with LF or CRLF line endings. Its only data output is the `onEvent` callback with a `ChatEvent` from `parseChatLine`. Choose the categories through the `parsing` options since the existing parser defaults disable all categories. Global events retain their existing announcement-message field. File contents, the handle and the cursor stay in memory during the reader lifecycle. The package makes no network requests and uses no persistent storage.

## Local file access on macOS

| Browser | Continuous tracking of a selected local file                                                                    |
| ------- | --------------------------------------------------------------------------------------------------------------- |
| Chrome  | Supported in a secure context with the native file picker and read permission.                                  |
| Brave   | Conditional on the experimental File System Access API being enabled and the picker being available at runtime. |
| Firefox | The local file picker API required by this adapter is unavailable. Use manual entry.                            |
| Safari  | The local file picker API required by this adapter is unavailable. Use manual entry.                            |

The browser caller should detect `window.showOpenFilePicker` in a secure context and call it directly from the user's activation gesture. Pass the selected handle to `createBrowserChatLogSource`. A regular file input supplies a `File` snapshot. Continuous tracking needs a handle that can obtain fresh snapshots through `getFile()`. The reader itself can run in a worker. The picker belongs in the page.

[Chrome File System Access documentation](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) · [Window compatibility data](https://github.com/mdn/browser-compat-data/blob/main/api/Window.json) · [Brave macOS support and flag](https://github.com/brave/brave-browser/issues/18979)

## Lifecycle

- Create the source and reader after the user chooses the file. Call `start()` on explicit activation. Construction performs no file access or polling.
- The browser adapter uses `queryPermission({ mode: 'read' })` on startup and before each poll. A startup failure returns `{ status: 'error', error }`. Later failures stop polling and call `onError`. When `reconnectRequired` is true, the caller can offer file selection or permission recovery from a user gesture and keep manual entry available. Supply a synchronous, non-throwing `onError` handler.
- `stop()` cancels polling and discards pending text. Restarting establishes a fresh baseline, so it skips activity during the pause. `dispose()` also releases the selected source and prevents restart. Reads already in progress may settle, but their results are discarded.
- Implement `ChatLogSource` to use another file access mechanism. If available, provide a snapshot identity that changes on replacement or reset.

The reader starts at EOF and discards the continuation of any historical line that was open at that point. It polls once a second by default and processes additions by byte offset. On file changes it can reread up to 64 bytes immediately before the cursor for continuity, plus a bounded tail sample when establishing a new baseline. A detected truncation or replacement resets to the new EOF. Bytes already present in the new file at detection time are skipped.

Browser handles expose size and modification time, with no stable file identity. A replacement that preserves the sampled bytes can escape detection. A same-size replacement with the same modification time can also escape detection. A selected path that becomes unavailable requires reconnection. Polling cadence can vary when the browser throttles background timers.
