import type { ChatEvent } from './chat-event.types.ts';
import type { ChatLogSnapshot, ChatLogSource } from './chat-log-source.ts';
import { parseChatLine, type ChatParsingOptions } from './parse-chat-line.ts';

const CHECKPOINT_BYTES = 64;
const DEFAULT_POLL_INTERVAL_MS = 1000;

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

type Cursor = {
  offset: number;
  identity?: string;
  lastModified?: number;
  checkpoint: Uint8Array;
};

type Run = {
  source: ChatLogSource;
  cursor?: Cursor;
  timer?: ReturnType<typeof setTimeout>;
  decoder: TextDecoder;
  partialLine: string;
  skipFirstLine: boolean;
};

/** Keep at most the last CHECKPOINT_BYTES from the old checkpoint and the appended bytes. */
function advanceCheckpoint(previous: Uint8Array, appended: Uint8Array): Uint8Array {
  if (appended.length >= CHECKPOINT_BYTES) return appended.slice(-CHECKPOINT_BYTES);

  const prior = previous.subarray(-(CHECKPOINT_BYTES - appended.length));
  const checkpoint = new Uint8Array(prior.length + appended.length);
  checkpoint.set(prior);
  checkpoint.set(appended, prior.length);
  return checkpoint;
}

/** Read the requested half-open byte range and reject incomplete views before advancing the cursor. */
async function readRange(snapshot: ChatLogSnapshot, start: number, end: number): Promise<Uint8Array> {
  const bytes = await snapshot.read(start, end);
  if (bytes.length !== end - start) {
    throw new DOMException('Incomplete chat log byte range', 'NotReadableError');
  }
  return bytes;
}

/** Map standard file access errors to public statuses without exposing file or chat data. */
function fileError(error: unknown): ChatLogReaderError {
  const name = error instanceof Error ? error.name : undefined;
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return { code: 'permission-required', reconnectRequired: true };
  }
  if (name === 'NotFoundError') {
    return { code: 'file-unavailable', reconnectRequired: true };
  }
  return { code: 'read-failed', reconnectRequired: true };
}

/** Follow a user-selected UTF-8 chat log locally and emit events from complete lines. */
export class ChatLogReader {
  private source?: ChatLogSource;
  private run?: Run;
  private readonly pollIntervalMs: number;

  /** Store the source and callbacks without accessing the file. The interval must fit a timer. */
  constructor(source: ChatLogSource, private readonly options: ChatLogReaderOptions) {
    this.source = source;
    this.pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
    if (!Number.isInteger(this.pollIntervalMs) || this.pollIntervalMs < 1 || this.pollIntervalMs > 2_147_483_647) {
      throw new RangeError('pollIntervalMs must be a positive timer interval');
    }
  }

  /** Check permission, establish a cursor at EOF, and schedule polling on success. */
  async start(): Promise<ChatLogStartResult> {
    if (!this.source) return { status: 'disposed' };
    if (this.run) return { status: 'already-active' };

    const run: Run = {
      source: this.source,
      decoder: new TextDecoder(),
      partialLine: '',
      skipFirstLine: false,
    };
    this.run = run;

    try {
      await this.readWithRetry(run);
    } catch (error) {
      if (this.run !== run) return { status: 'stopped' };
      this.stop();
      return { status: 'error', error: fileError(error) };
    }

    if (this.run !== run) return { status: 'stopped' };
    this.schedule(run);
    return { status: 'running' };
  }

  /** Cancel polling and discard the cursor and partial line. Pending reads cannot emit events. */
  stop(): void {
    clearTimeout(this.run?.timer);
    this.run = undefined;
  }

  /** Stop permanently and release the selected source. */
  dispose(): void {
    this.stop();
    this.source = undefined;
  }

  /** Schedule a poll after the prior one completes, so a run has only one poll in flight. */
  private schedule(run: Run): void {
    run.timer = setTimeout(() => {
      void this.poll(run);
    }, this.pollIntervalMs);
  }

  /** Read and emit one batch, or stop and report a typed polling failure. */
  private async poll(run: Run): Promise<void> {
    let appended: Uint8Array | undefined;
    try {
      appended = await this.readWithRetry(run);
    } catch (error) {
      this.fail(run, fileError(error));
      return;
    }

    if (this.run !== run) return;
    try {
      if (appended?.length) this.emitCompleteLines(run, appended);
    } catch {
      this.fail(run, { code: 'processing-failed', reconnectRequired: false });
      return;
    }
    if (this.run === run) this.schedule(run);
  }

  /** Stop the current run before notifying its consumer, ignoring obsolete reads. */
  private fail(run: Run, error: ChatLogReaderError): void {
    if (this.run !== run) return;
    this.stop();
    this.options.onError(error);
  }

  /** A browser File may become unreadable during an append. Retry once with a fresh view. */
  private async readWithRetry(run: Run): Promise<Uint8Array | undefined> {
    try {
      return await this.readChanges(run);
    } catch (error) {
      if (this.run !== run || !(error instanceof Error) || error.name !== 'NotReadableError') throw error;
      return this.readChanges(run);
    }
  }

  /** Check permission, rebase on detected file changes, and commit only fully read ranges. */
  private async readChanges(run: Run): Promise<Uint8Array | undefined> {
    const allowed = await run.source.hasReadPermission();
    if (this.run !== run) return;
    if (!allowed) {
      const error = new Error('Local chat log read permission is required');
      error.name = 'NotAllowedError';
      throw error;
    }

    const snapshot = await run.source.getSnapshot();
    if (this.run !== run) return;

    const cursor = run.cursor;
    if (!cursor || snapshot.identity !== cursor.identity || snapshot.size < cursor.offset) {
      await this.resetCursor(run, snapshot);
      return;
    }

    if (snapshot.size === cursor.offset && snapshot.lastModified !== undefined && cursor.lastModified !== undefined) {
      if (snapshot.lastModified !== cursor.lastModified) await this.resetCursor(run, snapshot);
      return;
    }

    if (cursor.checkpoint.length) {
      const checkpoint = await readRange(snapshot, cursor.offset - cursor.checkpoint.length, cursor.offset);
      if (this.run !== run) return;
      if (!cursor.checkpoint.every((byte, index) => byte === checkpoint[index])) {
        await this.resetCursor(run, snapshot);
        return;
      }
    }

    if (snapshot.size === cursor.offset) {
      cursor.lastModified = snapshot.lastModified;
      return;
    }

    const appended = await readRange(snapshot, cursor.offset, snapshot.size);
    if (this.run !== run) return;
    run.cursor = {
      offset: snapshot.size,
      identity: snapshot.identity,
      lastModified: snapshot.lastModified,
      checkpoint: advanceCheckpoint(cursor.checkpoint, appended),
    };
    return appended;
  }

  /** Rebase at EOF using a complete bounded tail sample and discard historical line fragments. */
  private async resetCursor(run: Run, snapshot: ChatLogSnapshot): Promise<void> {
    const start = Math.max(0, snapshot.size - CHECKPOINT_BYTES);
    const checkpoint = snapshot.size ? await readRange(snapshot, start, snapshot.size) : new Uint8Array();
    if (this.run !== run) return;
    run.cursor = { offset: snapshot.size, identity: snapshot.identity, lastModified: snapshot.lastModified, checkpoint };
    run.decoder = new TextDecoder();
    run.partialLine = '';
    run.skipFirstLine = checkpoint.length > 0 && checkpoint[checkpoint.length - 1] !== 0x0a;
  }

  /** Decode appended bytes across reads, keeping the final fragment until its LF or CRLF arrives. */
  private emitCompleteLines(run: Run, appended: Uint8Array): void {
    const lines = (run.partialLine + run.decoder.decode(appended, { stream: true })).split('\n');
    run.partialLine = lines.pop() ?? '';
    if (run.skipFirstLine) {
      run.skipFirstLine = !lines.length;
      run.partialLine = run.skipFirstLine ? '' : run.partialLine;
      lines.shift();
    }

    for (const line of lines) {
      for (const event of parseChatLine(line.replace(/\r$/, ''), this.options.parsing)) {
        if (this.run !== run) return;
        this.options.onEvent(event);
      }
      if (this.run !== run) return;
    }
  }
}
