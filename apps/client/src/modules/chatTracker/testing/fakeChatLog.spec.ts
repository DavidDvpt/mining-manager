import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  ChatLogReader,
  chatParserConfig,
  createBrowserChatLogSource,
} from '@em-app/workers';
import { fakeChatLog, systemLine } from './fakeChatLog';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

it('lets the real reader pick up lines appended after it started', async () => {
  const log = fakeChatLog(
    `${systemLine('You have claimed a resource! (Old)')}\n`,
  );
  const onEvent = vi.fn();
  const reader = new ChatLogReader(createBrowserChatLogSource(log.handle), {
    onEvent,
    onError: vi.fn(),
    parsing: { categories: { ...chatParserConfig, claims: true } },
  });

  expect(await reader.start()).toEqual({ status: 'running' });
  log.append(systemLine('You have claimed a resource! (Oil)'));
  await vi.advanceTimersByTimeAsync(1000);

  expect(onEvent).toHaveBeenCalledExactlyOnceWith({
    category: 'claims',
    type: 'claim-found',
    payload: { resource: 'Oil', timestamp: '2025-01-02 03:04:05' },
  });
  reader.dispose();
});
