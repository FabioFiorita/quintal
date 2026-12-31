import * as SecureStore from "expo-secure-store";
import type { SessionStore } from "../client/session-store.ts";

export function phoneSession(key: string): SessionStore {
  return {
    get: () => SecureStore.getItemAsync(key),
    set: (token) =>
      token === null
        ? SecureStore.deleteItemAsync(key)
        : SecureStore.setItemAsync(key, token, {
            keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
          }),
  };
}
