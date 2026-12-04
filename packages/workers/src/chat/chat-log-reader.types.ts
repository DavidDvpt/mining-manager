import type { ChatEvent } from './chat-event.types.ts';
import type { ChatLogSource } from './chat-log-source.ts';
import type { ChatParsingOptions } from './parse-chat-line.ts';

export type ChatLogReaderError =
  | { readonly code: 'permission-required' | 'file-unavailable' | 'read-failed'; readonly reconnectRequired: true }
  | { readonly code: 'processing-failed'; readonly reconnectRequired: false };

export type ChatLogStartResult =
  | { readonly status: 'running' | 'already-active' | 'stopped' | 'disposed' }
  | { readonly status: 'error'; readonly error: ChatLogReaderError };

export interface ChatLogReaderOptions {
  readonly parsing?: ChatParsingOptions;
  readonly pollIntervalMs?: number;
  readonly onEvent: (event: ChatEvent) => void;
  readonly onError: (error: ChatLogReaderError) => void;
}

export type Cursor = {
  offset: number;
  identity?: string;
  lastModified?: number;
  checkpoint: Uint8Array;
};

export type Run = {
  source: ChatLogSource;
  cursor?: Cursor;
  timer?: ReturnType<typeof setTimeout>;
  decoder: TextDecoder;
  partialLine: string;
  skipFirstLine: boolean;
};

