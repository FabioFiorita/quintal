import type { Keychain, KeychainOptions } from "./session.ts";
import type { SavedSnapshot, WidgetShelf } from "./widgets.ts";

export function createLocalWidgetShelf() {
  let saved: SavedSnapshot | null = null;
  let reloads = 0;
  const shelf: WidgetShelf = {
    async writeSnapshot(next) {
      saved = next === null ? null : (JSON.parse(JSON.stringify(next)) as SavedSnapshot);
    },
    async reloadWidgets() {
      reloads += 1;
    },
  };
  return { shelf, saved: () => saved, reloads: () => reloads };
}

export interface LocalKeychainItem {
  readonly group: string | null;
  readonly key: string;
  readonly value: string;
  readonly accessible: number | null;
}

export function createLocalKeychain() {
  const items = new Map<string, LocalKeychainItem>();
  const slot = (key: string, options?: KeychainOptions) => `${options?.accessGroup ?? ""}\n${key}`;
  const keychain: Keychain = {
    async getItemAsync(key, options) {
      return items.get(slot(key, options))?.value ?? null;
    },
    async setItemAsync(key, value, options) {
      items.set(slot(key, options), {
        group: options?.accessGroup ?? null,
        key,
        value,
        accessible: options?.keychainAccessible ?? null,
      });
    },
    async deleteItemAsync(key, options) {
      items.delete(slot(key, options));
    },
  };
  return { keychain, items: () => [...items.values()] };
}
