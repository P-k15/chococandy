/** Storage abstraction enabling localStorage persistence in browser and deterministic in-memory fallback in tests/SSR. */
export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStorage implements StorageAdapter {
  private readonly store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }
}

const fallbackStorage = new MemoryStorage();

export function getDefaultStorage(): StorageAdapter {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return fallbackStorage;
}

export function readJsonStorage<T>(
  key: string,
  fallback: T,
  storage: StorageAdapter = getDefaultStorage(),
): T {
  try {
    const raw = storage.getItem(key);
    if (raw === null) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage<T>(
  key: string,
  value: T,
  storage: StorageAdapter = getDefaultStorage(),
): void {
  storage.setItem(key, JSON.stringify(value));
}

export function removeStorageKey(
  key: string,
  storage: StorageAdapter = getDefaultStorage(),
): void {
  storage.removeItem(key);
}
