import { machineStore } from "./features/machines/store.ts";
import { preferenceStore } from "./features/preferences/store.ts";
import { syncedTopicStore } from "./features/synced-topics/store.ts";

export const porcelainStores = (db: D1Database) => ({
  machines: machineStore(db),
  preferences: preferenceStore(db),
  syncedTopics: syncedTopicStore(db),
  deleteAccountData: async () => {},
});
