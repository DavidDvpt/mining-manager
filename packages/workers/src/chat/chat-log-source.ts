/** A file view and its byte ranges from one polling attempt. */
export interface ChatLogSnapshot {
  readonly size: number;
  readonly lastModified?: number;
  /** A source may supply a token that changes when the file is replaced or reset. */
  readonly identity?: string;
  /** Read exactly the bytes in the half-open range [start, end), or reject. */
  read(start: number, end: number): Promise<Uint8Array>;
}

/** Read-only access to a user-selected log, independent of how it was selected. */
export interface ChatLogSource {
  /** Check current permission without prompting or reading the file. */
  hasReadPermission(): Promise<boolean>;
  /** Open a fresh view of the log after permission has been checked. */
  getSnapshot(): Promise<ChatLogSnapshot>;
}
