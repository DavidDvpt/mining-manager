import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getTrackerAvailability,
  isChatLog,
  pickTrackerFile,
  readerFailure,
  requestReadPermission,
} from './chatTrackerFile';
import { fakeChatLog } from './testing/fakeChatLog';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getTrackerAvailability', () => {
  it('requires a secure context even when the picker exists', () => {
    vi.stubGlobal('isSecureContext', false);
    vi.stubGlobal('showOpenFilePicker', vi.fn());
    expect(getTrackerAvailability()).toBe('secure-context-required');
  });

  it('requires the native picker', () => {
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('showOpenFilePicker', undefined);
    expect(getTrackerAvailability()).toBe('picker-unavailable');
  });

  it('is available with both', () => {
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('showOpenFilePicker', vi.fn());
    expect(getTrackerAvailability()).toBe('available');
  });
});

describe('pickTrackerFile', () => {
  it('returns the chosen handle', async () => {
    const { handle } = fakeChatLog();
    vi.stubGlobal('showOpenFilePicker', vi.fn().mockResolvedValue([handle]));
    await expect(pickTrackerFile()).resolves.toBe(handle);
  });

  it('treats a cancelled picker as no selection', async () => {
    vi.stubGlobal(
      'showOpenFilePicker',
      vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')),
    );
    await expect(pickTrackerFile()).resolves.toBeUndefined();
  });

  it('reports other picker failures', async () => {
    vi.stubGlobal('showOpenFilePicker', vi.fn().mockRejectedValue(new Error('boom')));
    await expect(pickTrackerFile()).rejects.toThrow('boom');
  });
});

it('accepts only chat.log, whatever its case', () => {
  expect(isChatLog(fakeChatLog('', 'Chat.LOG').handle)).toBe(true);
  expect(isChatLog(fakeChatLog('', 'chat.txt').handle)).toBe(false);
});

describe('requestReadPermission', () => {
  it('reflects the browser answer', async () => {
    const log = fakeChatLog();
    log.answerRequestWith('denied');
    await expect(requestReadPermission(log.handle)).resolves.toBe(false);
    log.answerRequestWith('granted');
    await expect(requestReadPermission(log.handle)).resolves.toBe(true);
  });

  it('is refused when the browser cannot ask again', async () => {
    const { handle } = fakeChatLog();
    await expect(
      requestReadPermission({ ...handle, requestPermission: undefined }),
    ).resolves.toBe(false);
  });
});

describe('readerFailure', () => {
  it('asks to resume when permission is missing', () => {
    expect(readerFailure({ code: 'permission-required', reconnectRequired: true })).toEqual({
      status: 'permission-required',
      message: 'TRACKER.PERMISSION_REQUIRED',
    });
  });

  it('asks to select the file again when it is gone', () => {
    expect(readerFailure({ code: 'file-unavailable', reconnectRequired: true })).toEqual({
      status: 'read-error',
      message: 'TRACKER.RECONNECT_REQUIRED',
    });
  });

  it('asks to restart after a read failure', () => {
    expect(readerFailure({ code: 'read-failed', reconnectRequired: true })).toEqual({
      status: 'read-error',
      message: 'TRACKER.RESTART_REQUIRED',
    });
  });
});
