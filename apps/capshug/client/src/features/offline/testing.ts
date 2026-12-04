import { memoryOfflineStorage as productOfflineStorage } from "@quintal/api/client/testing";
import { offlineStorageKey } from "./persist.ts";

export function memoryOfflineStorage() {
  return productOfflineStorage(offlineStorageKey);
}
