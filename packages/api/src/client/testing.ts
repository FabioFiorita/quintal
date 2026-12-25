import type { PersistedClient } from "@tanstack/query-persist-client-core";
import { expect } from "vitest";
import { memoryStorage } from "./local.ts";
import { offlineStorageKey } from "./offline.ts";

export function memoryOfflineStorage(prefix: string) {
  const storageKey = offlineStorageKey(prefix);
  const storage = memoryStorage();
  return {
    ...storage,
    saved() {
      const text = storage.getItem(storageKey);
      return text === null ? undefined : (JSON.parse(text) as PersistedClient);
    },
    save(client: unknown) {
      storage.setItem(storageKey, JSON.stringify(client));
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
