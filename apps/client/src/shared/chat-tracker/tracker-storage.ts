import type { TrackerFile } from './tracker.types';

type TrackerPreferences = { file: TrackerFile; enabled: boolean };

const storeName = 'preferences';
const preferencesByUser = new Map<string, TrackerPreferences | undefined>();

/** Open the existing local handle store so previously saved preferences remain available. */
function openTrackerStorage(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('mining-chat-tracker', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Restore this user's handle and activation preference without prompting for permission. */
export async function loadTrackerPreferences(
  userId: string,
): Promise<TrackerPreferences | undefined> {
  if (preferencesByUser.has(userId)) return preferencesByUser.get(userId);
  try {
    const db = await openTrackerStorage();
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
      if (!preferencesByUser.has(userId)) preferencesByUser.set(userId, saved);
    } finally {
      db.close();
    }
  } catch {
    // The in-memory preference still works when browser storage is unavailable.
  }
  return preferencesByUser.get(userId);
}

/** Remember only the handle and activation preference, or remove both when consent is withdrawn. */
export async function saveTrackerPreferences(
  userId: string,
  preferences?: TrackerPreferences,
): Promise<void> {
  preferencesByUser.set(userId, preferences);
  try {
    const db = await openTrackerStorage();
    try {
      if (preferencesByUser.get(userId) !== preferences) return;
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
    // Keep the preference for navigation within the open app.
  }
}
