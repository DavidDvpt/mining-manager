import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canPickBrowserChatLog,
  chatParserConfig,
  ChatLogReader,
  createBrowserChatLogSource,
  type BrowserChatLogHandle,
  type ChatLogSource,
} from '../index.ts';

const INTERVAL = 100;
const encoder = new TextEncoder();
const claim = 'You have claimed a resource! (Oil)';
const oilEvent = { category: 'claims', type: 'claim-found', payload: { resource: 'Oil' } };

/** Model a file with separate immutable views, revocable permission and recorded range reads. */
function setup(initial = '') {
  let bytes = encoder.encode(initial);
  let lastModified = 0;
  let identity = 'file';
  const ranges = vi.fn<(start: number, end: number) => void>();
  const source = {
    hasReadPermission: vi.fn<ChatLogSource['hasReadPermission']>().mockResolvedValue(true),
    getSnapshot: vi.fn<ChatLogSource['getSnapshot']>(async () => {
      const current = bytes;
      return {
        size: current.length,
        lastModified,
        identity,
        /** Return the requested bytes from the view captured when the file was opened. */
        async read(start, end) {
          ranges(start, end);
          return current.slice(start, end);
        },
      };
    }),
  };
  const onEvent = vi.fn();
  const onError = vi.fn();
  const reader = new ChatLogReader(source, {
    onEvent,
    onError,
    pollIntervalMs: INTERVAL,
    parsing: { categories: { ...chatParserConfig, claims: true, receivedItems: true } },
  });

  return {
    reader, source, onEvent, onError, ranges,
    /** Overwrite the file, optionally supplying a new identity, and advance its timestamp. */
    replace(text: string, newIdentity = identity) {
      bytes = encoder.encode(text);
      identity = newIdentity;
      lastModified++;
    },
    /** Append text or raw bytes, allowing UTF-8 characters to span snapshots. */
    append(value: string | Uint8Array) {
      const added = typeof value === 'string' ? encoder.encode(value) : value;
      const updated = new Uint8Array(bytes.length + added.length);
      updated.set(bytes);
      updated.set(added, bytes.length);
      bytes = updated;
      lastModified++;
    },
  };
}

/** Run one polling interval and flush the associated async reads. */
function poll() {
  return vi.advanceTimersByTimeAsync(INTERVAL);
}

/** Create a pending operation that the test can complete at a chosen point. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

describe('ChatLogReader', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('only starts explicitly, clears timers on stop and dispose, and rechecks on restart', async () => {
    const { reader, source, onEvent, append } = setup();
    await poll();
    expect(source.hasReadPermission).not.toHaveBeenCalled();
    expect(source.getSnapshot).not.toHaveBeenCalled();

    const starting = reader.start();
    await expect(reader.start()).resolves.toEqual({ status: 'already-active' });
    await expect(starting).resolves.toEqual({ status: 'running' });

    reader.stop();
    expect(vi.getTimerCount()).toBe(0);
    append(claim + '\n');
    await poll();
    expect(source.hasReadPermission).toHaveBeenCalledTimes(1);

    await expect(reader.start()).resolves.toEqual({ status: 'running' });
    expect(source.hasReadPermission).toHaveBeenCalledTimes(2);
    await poll();
    expect(onEvent).not.toHaveBeenCalled();

    reader.dispose();
    expect(vi.getTimerCount()).toBe(0);
    await expect(reader.start()).resolves.toEqual({ status: 'disposed' });
  });

  it('uses the existing parser and emits only typed events without network or storage access', async () => {
    const { reader, onEvent, append, ranges } = setup('old entry\n'.repeat(100));
    const fetch = vi.spyOn(globalThis, 'fetch');
    const setItem = vi.fn();
    const openDatabase = vi.fn();
    vi.stubGlobal('localStorage', { setItem });
    vi.stubGlobal('sessionStorage', { setItem });
    vi.stubGlobal('indexedDB', { open: openDatabase });
    try {
      await reader.start();
      expect(ranges.mock.calls).toEqual([[936, 1000]]);
      const additions = `[Private] [] local chat only\n[System] [] ${claim}\r\n`;
      append(additions);
      await poll();

      expect(onEvent.mock.calls).toEqual([[oilEvent]]);
      expect(ranges.mock.calls).toEqual([[936, 1000], [936, 1000], [1000, 1000 + additions.length]]);
      expect(fetch).not.toHaveBeenCalled();
      expect(setItem).not.toHaveBeenCalled();
      expect(openDatabase).not.toHaveBeenCalled();

      ranges.mockClear();
      await poll();
      await poll();
      expect(ranges).not.toHaveBeenCalled();
      expect(onEvent).toHaveBeenCalledTimes(1);
    } finally {
      reader.dispose();
      fetch.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('logs ordinary chat and emits mining data from new browser file snapshots', async () => {
    const historical = '[System] [12:00:00] You have claimed a resource! (Historical)\n';
    const initial = new File([historical], 'chat.log', { lastModified: 1 });
    const updated = new File([
      historical,
      '[Local] [12:00:01] Test message\n',
      `[System] [12:00:02] ${claim}\r\n`,
    ], 'chat.log', { lastModified: 2 });
    const getFile = vi.fn().mockResolvedValue(initial);
    const source = createBrowserChatLogSource({
      queryPermission: vi.fn().mockResolvedValue('granted'),
      getFile,
    });
    const onEvent = vi.fn();
    const reader = new ChatLogReader(source, {
      onEvent,
      onError: vi.fn(),
      pollIntervalMs: INTERVAL,
      parsing: { categories: { ...chatParserConfig, claims: true } },
    });
    const log = vi.spyOn(console, 'log');

    try {
      await reader.start();
      await poll();
      expect(log).not.toHaveBeenCalled();
      expect(onEvent).not.toHaveBeenCalled();

      getFile.mockResolvedValue(updated);
      await poll();
      await poll();

      expect(log.mock.calls.filter(([message]) => message === '[chat-worker] line read'))
        .toEqual([
          ['[chat-worker] line read', { matchedEvents: 0 }],
          ['[chat-worker] line read', { matchedEvents: 1 }],
        ]);
      expect(onEvent).toHaveBeenCalledExactlyOnceWith({
        ...oilEvent,
        payload: { ...oilEvent.payload, timestamp: '12:00:02' },
      });

      log.mockClear();
      reader.stop();
      await poll();
      expect(log).not.toHaveBeenCalled();
    } finally {
      reader.dispose();
      log.mockRestore();
    }
  });

  it('buffers an incomplete line, including split UTF-8 characters and a split CRLF', async () => {
    const { reader, append, onEvent } = setup();
    await reader.start();
    append('You received Min');
    const accent = encoder.encode('é');
    append(accent.subarray(0, 1));
    await poll();
    append(accent.subarray(1));
    append('ral x (2) Value: 0.10 PED\r');
    await poll();
    expect(onEvent).not.toHaveBeenCalled();

    append('\n');
    await poll();
    expect(onEvent.mock.calls).toEqual([[{
      category: 'receivedItems',
      type: 'item-received',
      payload: { item: 'Minéral', quantity: '2', ttValue: '0.10' },
    }]]);
  });

  it('discards a historical line whose terminator arrives after activation', async () => {
    const { reader, append, onEvent } = setup('You have claimed a resource! ');
    await reader.start();
    append('(Historical)');
    await poll();
    expect(onEvent).not.toHaveBeenCalled();
    append(`\n${claim}\n`);
    await poll();
    expect(onEvent.mock.calls).toEqual([[oilEvent]]);
  });

  it.each(['truncate', 'same size', 'larger', 'new identity'] as const)(
    'rebases at EOF and discards pending text after a file reset (%s)',
    async (change) => {
      const { reader, append, replace, onEvent, ranges } = setup();
      await reader.start();
      const partial = 'You have claimed a resource! (Old';
      append(partial);
      await poll();
      expect(onEvent).not.toHaveBeenCalled();

      const replacement = change === 'truncate' ? '' :
        change === 'same size' ? 'x'.repeat(partial.length - 1) + '\n' :
        change === 'larger' ? `${claim}\n${partial}\n` : partial;
      replace(replacement, change === 'new identity' ? 'different-file' : undefined);
      ranges.mockClear();
      await poll();
      expect(onEvent).not.toHaveBeenCalled();
      expect(ranges.mock.calls.length).toBeLessThanOrEqual(2);

      append(change === 'new identity' ? `)\n${claim}\n` : claim + '\n');
      await poll();
      expect(onEvent.mock.calls).toEqual([[oilEvent]]);
    },
  );

  it('reports a restart that requires permission without opening or reading the file', async () => {
    const { reader, source, ranges, onError } = setup(claim + '\n');
    await reader.start();
    reader.stop();
    source.getSnapshot.mockClear();
    ranges.mockClear();
    source.hasReadPermission.mockResolvedValue(false);

    await expect(reader.start()).resolves.toEqual({
      status: 'error',
      error: { code: 'permission-required', reconnectRequired: true },
    });
    expect(source.getSnapshot).not.toHaveBeenCalled();
    expect(ranges).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('discards a buffered fragment after a same-size rewrite outside the continuity sample', async () => {
    const { reader, append, replace, onEvent } = setup();
    const tail = `\n${'x'.repeat(64)}\nYou have claimed a resource! (Old`;
    await reader.start();
    append('before' + tail);
    await poll();

    replace('edited' + tail);
    await poll();
    append(`)\n${claim}\n`);
    await poll();

    expect(onEvent.mock.calls).toEqual([[oilEvent]]);
  });

  it('stops and reports revoked permission before opening another snapshot', async () => {
    const { reader, source, onError, append, onEvent } = setup();
    await reader.start();
    source.hasReadPermission.mockResolvedValue(false);
    append(claim + '\n');
    await poll();
    await poll();

    expect(onError.mock.calls).toEqual([[{ code: 'permission-required', reconnectRequired: true }]]);
    expect(source.getSnapshot).toHaveBeenCalledTimes(1);
    expect(onEvent).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ['NotFoundError', 'file-unavailable'],
    ['NotAllowedError', 'permission-required'],
  ])('signals reconnection if opening the selected file throws %s', async (name, code) => {
    const { reader, source, onEvent, onError } = setup();
    await reader.start();
    source.getSnapshot.mockRejectedValueOnce(new DOMException('Cannot open file', name));
    await poll();

    expect(onError.mock.calls).toEqual([[{ code, reconnectRequired: true }]]);
    expect(onEvent).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reopens a stale file view without losing the previous cursor or duplicating events', async () => {
    const { reader, source, append, onEvent, onError } = setup();
    await reader.start();
    append(claim + '\n');
    source.getSnapshot.mockResolvedValueOnce({
      size: claim.length + 1,
      identity: 'file',
      read: vi.fn().mockRejectedValue(new DOMException('Stale snapshot', 'NotReadableError')),
    });
    await poll();
    await poll();

    expect(onEvent.mock.calls).toEqual([[oilEvent]]);
    expect(onError).not.toHaveBeenCalled();
  });

  it('retries a short range without committing missing bytes or parsing the partial batch', async () => {
    const { reader, source, append, onEvent, onError } = setup();
    await reader.start();
    const addition = claim + '\n';
    append(addition);
    const read = vi.fn().mockResolvedValue(encoder.encode(addition.slice(0, -1)));
    source.getSnapshot.mockResolvedValueOnce({ size: addition.length, identity: 'file', read });
    await poll();
    await poll();

    expect(read).toHaveBeenCalledExactlyOnceWith(0, addition.length);
    expect(onEvent.mock.calls).toEqual([[oilEvent]]);
    expect(onError).not.toHaveBeenCalled();
  });

  it('ignores a late permission result after stop during start', async () => {
    const { reader, source } = setup();
    const permission = deferred<boolean>();
    source.hasReadPermission.mockReturnValueOnce(permission.promise);
    const starting = reader.start();
    reader.stop();
    permission.resolve(true);

    await expect(starting).resolves.toEqual({ status: 'stopped' });
    expect(source.getSnapshot).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('discards an in-flight batch on disposal and does not overlap polls', async () => {
    const { reader, source, onEvent, onError } = setup();
    await reader.start();
    const pending = deferred<Uint8Array>();
    const addition = encoder.encode(claim + '\n');
    const read = vi.fn().mockReturnValue(pending.promise);
    source.getSnapshot.mockResolvedValueOnce({ size: addition.length, identity: 'file', read });
    await poll();
    expect(read).toHaveBeenCalledTimes(1);
    await poll();
    expect(source.getSnapshot).toHaveBeenCalledTimes(2);

    reader.dispose();
    pending.resolve(addition);
    await poll();
    expect(onEvent).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('canPickBrowserChatLog', () => {
  it('requires a callable picker and a secure context without invoking the picker', () => {
    const showOpenFilePicker = vi.fn();

    expect(canPickBrowserChatLog({ isSecureContext: true, showOpenFilePicker })).toBe(true);
    expect(canPickBrowserChatLog({ isSecureContext: false, showOpenFilePicker })).toBe(false);
    expect(canPickBrowserChatLog({ isSecureContext: true })).toBe(false);
    expect(canPickBrowserChatLog({ isSecureContext: true, showOpenFilePicker: true })).toBe(false);
    expect(showOpenFilePicker).not.toHaveBeenCalled();
  });
});

describe('createBrowserChatLogSource', () => {
  it('checks read-only permissions and retrieves fresh Files using bounded slices', async () => {
    const first = new File(['earlier'], 'chat.log', { lastModified: 1 });
    const updated = new File(['earlier now'], 'chat.log', { lastModified: 2 });
    const queryPermission = vi.fn<BrowserChatLogHandle['queryPermission']>()
      .mockResolvedValueOnce('prompt')
      .mockResolvedValueOnce('denied')
      .mockResolvedValue('granted');
    const getFile = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(updated);
    const source = createBrowserChatLogSource({ queryPermission, getFile });
    const slice = vi.spyOn(updated, 'slice');

    expect(await source.hasReadPermission()).toBe(false);
    expect(await source.hasReadPermission()).toBe(false);
    expect(getFile).not.toHaveBeenCalled();
    expect(await source.hasReadPermission()).toBe(true);
    expect(queryPermission).toHaveBeenLastCalledWith({ mode: 'read' });
    expect(await source.getSnapshot()).toMatchObject({ size: 7, lastModified: 1 });
    const snapshot = await source.getSnapshot();
    expect(snapshot).toMatchObject({ size: 11, lastModified: 2 });
    expect(await snapshot.read(8, 11)).toEqual(encoder.encode('now'));
    expect(slice).toHaveBeenCalledExactlyOnceWith(8, 11);
  });
});
