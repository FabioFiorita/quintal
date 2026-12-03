import type { PersistedClient } from "@tanstack/query-persist-client-core";
import { offlineStorageKey, type OfflineStorage } from "./persist.ts";

export function memoryOfflineStorage() {
  const values = new Map<string, string>();
  const storage: OfflineStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
  return {
    ...storage,
    saved() {
      const text = values.get(offlineStorageKey);
      return text === undefined ? undefined : (JSON.parse(text) as PersistedClient);
    },
    save(client: unknown) {
      values.set(offlineStorageKey, JSON.stringify(client));
    },
  };
}
