import type { PersistedClient } from "@tanstack/query-persist-client-core";
import type { OfflineStorage } from "./offline.ts";

export function memoryOfflineStorage(storageKey: string) {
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
export {
  connectionChange,
  story,
  storyBatches,
  storyWorld,
  type Moment,
} from "./network-stories.ts";
export { unreliableNetwork, type Connection } from "./unreliable-network.ts";
