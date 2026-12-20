import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrackerFile } from './chatTracker.types';

// fake-indexeddb cannot clone functions, so a plain object stands in for the handle.
const file = { name: 'chat.log' } as TrackerFile;

/** Load the storage module afresh, as after a page reload (empty memory cache). */
async function reload() {
  vi.resetModules();
  return import('./chatTrackerStorage');
}

beforeEach(() => {
  indexedDB.deleteDatabase('chat-tracker');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('tracker preferences', () => {
  it('survive a reload and stay separate for each user', async () => {
    const first = await reload();
    await first.saveTrackerPreferences('ada', { file, enabled: true });

    const next = await reload();
    expect(await next.loadTrackerPreferences('ada')).toEqual({
      file,
      enabled: true,
    });
    expect(await next.loadTrackerPreferences('bob')).toBeUndefined();
  });

  it('are removed when the file is forgotten', async () => {
    const storage = await reload();
    await storage.saveTrackerPreferences('ada', { file, enabled: false });
    await storage.saveTrackerPreferences('ada');

    const next = await reload();
    expect(await next.loadTrackerPreferences('ada')).toBeUndefined();
  });

  it('remove the former mining-only database', async () => {
    const remove = vi.spyOn(indexedDB, 'deleteDatabase');
    const storage = await reload();
    await storage.loadTrackerPreferences('ada');
    expect(remove).toHaveBeenCalledWith('mining-chat-tracker');
  });

  it('keep working for the visit when browser storage is unavailable', async () => {
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new Error('blocked');
      },
      deleteDatabase: () => {
        throw new Error('blocked');
      },
    });
    const storage = await reload();
    await storage.saveTrackerPreferences('ada', { file, enabled: true });
    expect(await storage.loadTrackerPreferences('ada')).toEqual({
      file,
      enabled: true,
    });
  });
});
