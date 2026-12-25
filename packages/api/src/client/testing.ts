import type { PersistedClient } from "@tanstack/query-persist-client-core";
import { expect } from "vitest";
import { offlineStorageKey, type OfflineStorage } from "./offline.ts";

export function memoryOfflineStorage(prefix: string) {
  const storageKey = offlineStorageKey(prefix);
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
      const text = values.get(storageKey);
      return text === undefined ? undefined : (JSON.parse(text) as PersistedClient);
    },
    save(client: unknown) {
      values.set(storageKey, JSON.stringify(client));
    },
  };
}

export function rejectionsAs<Body extends { readonly error: string }>(
  ApiError: new (status: number, body: Body) => Error,
) {
  return async (promise: Promise<unknown>, status: number, error: Body["error"]) => {
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({ status, body: { error } });
  };
}
