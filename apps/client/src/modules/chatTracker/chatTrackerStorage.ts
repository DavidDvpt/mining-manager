import type { TrackerPreferences } from './chatTracker.types';

const databaseName = 'chat-tracker';
const legacyDatabaseName = 'mining-chat-tracker';
const storeName = 'preferences';
const cache = new Map<string, TrackerPreferences | undefined>();
let legacyRemoved = false;

/** Open the preferences database, removing the former mining-only database once. */
function openStorage(): Promise<IDBDatabase> {
  if (!legacyRemoved) {
    legacyRemoved = true;
    try {
      indexedDB.deleteDatabase(legacyDatabaseName);
    } catch {
      // Storage may be unavailable; nothing to clean up then.
    }
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Restore this user's handle and activation state without prompting for permission. */
export async function loadTrackerPreferences(
  userId: string,
): Promise<TrackerPreferences | undefined> {
  if (cache.has(userId)) return cache.get(userId);
  try {
    const db = await openStorage();
    try {
      const saved = await new Promise<TrackerPreferences | undefined>(
        (resolve, reject) => {
          const request = db
            .transaction(storeName)
            .objectStore(storeName)
            .get(userId);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        },
      );
      if (!cache.has(userId)) cache.set(userId, saved);
    } finally {
      db.close();
    }
  } catch {
    // The in-memory value still works when browser storage is unavailable.
  }
  return cache.get(userId);
}

/** Remember the handle and activation state, or forget both when none is given. */
export async function saveTrackerPreferences(
  userId: string,
  preferences?: TrackerPreferences,
): Promise<void> {
  cache.set(userId, preferences);
  try {
    const db = await openStorage();
    try {
      // A newer save for this user already superseded this one.
      if (cache.get(userId) !== preferences) return;
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        if (preferences) store.put(preferences, userId);
        else store.delete(userId);
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
  } catch {
    // Keep the preference for the rest of this visit.
  }
}
