# Chat log reader

`ChatLogReader` follows a user-selected UTF-8 chat log with LF or CRLF line endings. It passes each `ChatEvent` from `parseChatLine` to the `onEvent` callback and logs the parsed event in the developer console. The console also logs each complete new line, including lines with zero matching events. Choose the categories through the `parsing` options since the existing parser defaults disable all categories. Global events retain their existing announcement-message field. File contents, the handle and the cursor stay in memory during the reader lifecycle. The package makes no network requests and uses no persistent storage.

## Local file access on Windows

| Browser         | Continuous tracking of a selected local file                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| Chrome and Edge | Supported in a secure context with the native file picker and read permission.                        |
| Brave           | Disabled by default. Available only where the experimental File System Access API exposes the picker. |
| Firefox         | The local file picker API required by this adapter is unavailable. Use manual entry.                  |

Call `canPickBrowserChatLog()` in the page to detect a secure context with `window.showOpenFilePicker`. Invoke the picker directly from the user's activation gesture and pass the selected handle to `createBrowserChatLogSource`. The reader checks read permission through that handle and uses `getFile()` for fresh snapshots. A regular file input supplies a single `File` snapshot. The origin private file system (OPFS) is scoped to the site and cannot open the user's existing log.

[Chrome File System Access documentation](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access) · [Picker compatibility data](https://web-platform-dx.github.io/web-features-explorer/features/file-system-access/) · [Brave feature flag](https://github.com/brave/brave-browser/issues/18979)

## Lifecycle

- Create the source and reader after the user chooses the file. Call `start()` after explicit activation or when resuming with saved consent and a remembered handle. Construction performs no file access or polling.
- The browser adapter uses `queryPermission({ mode: 'read' })` on startup and before each poll. A startup failure returns `{ status: 'error', error }`. Later failures stop polling and call `onError`. When `reconnectRequired` is true, the caller can offer file selection or permission recovery from a user gesture and keep manual entry available. Supply a synchronous, non-throwing `onError` handler.
- `stop()` cancels polling and discards pending text. Restarting establishes a fresh baseline, so it skips activity during the pause. `dispose()` also releases the selected source and prevents restart. Reads already in progress may settle, but their results are discarded.
- Implement `ChatLogSource` to use another file access mechanism. If available, provide a snapshot identity that changes on replacement or reset.

The reader starts at EOF and discards the continuation of any historical line that was open at that point. It polls once a second by default and processes additions by byte offset. To check continuity it can reread up to 64 bytes immediately before the cursor. A detected truncation, replacement or modification time change at the same size resets the cursor to EOF using a bounded tail sample. Bytes already present at detection time are skipped. If a browser snapshot becomes unreadable during a write or the source returns an incomplete range, the reader retries once with a fresh snapshot and keeps the previous cursor until a complete read succeeds.

Browser handles expose size and modification time, with no stable file identity. A replacement that preserves the sampled bytes can escape detection. A same-size replacement with the same modification time can also escape detection. A selected path that becomes unavailable requires reconnection. Polling cadence can vary when the browser throttles background timers.
