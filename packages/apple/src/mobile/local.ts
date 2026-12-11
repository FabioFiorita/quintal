import type { AlarmAccess, AlarmClock, PhoneAlarm } from "./alarms.ts";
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
  readonly group: string;
  readonly key: string;
  readonly value: string;
  readonly accessible: number | null;
}

export function createLocalKeychain({ ownGroup }: { ownGroup: string }) {
  let items: LocalKeychainItem[] = [];
  const matches = (key: string, options?: KeychainOptions) => (item: LocalKeychainItem) =>
    item.key === key && (options?.accessGroup === undefined || item.group === options.accessGroup);
  const keychain: Keychain = {
    async getItemAsync(key, options) {
      return items.find(matches(key, options))?.value ?? null;
    },
    async setItemAsync(key, value, options) {
      const group = options?.accessGroup ?? ownGroup;
      items = [
        ...items.filter((item) => !(item.key === key && item.group === group)),
        { group, key, value, accessible: options?.keychainAccessible ?? null },
      ];
    },
    async deleteItemAsync(key, options) {
      items = items.filter((item) => !matches(key, options)(item));
    },
  };
  return { keychain, items: () => items };
}

export function createLocalAlarmClock({
  access = "not_asked",
  answer = "allowed",
}: { access?: AlarmAccess; answer?: "allowed" | "denied" } = {}) {
  let current = access;
  let scheduled: PhoneAlarm[] = [];
  let requests = 0;
  const clock: AlarmClock = {
    async access() {
      return current;
    },
    async requestAccess() {
      requests += 1;
      if (current === "not_asked") current = answer;
      return current;
    },
    async replace(alarms) {
      scheduled = current === "allowed" ? structuredClone([...alarms]) : [];
      return scheduled.map(({ id }) => id);
    },
    async cancel(ids) {
      scheduled = scheduled.filter(({ id }) => !ids.includes(id));
    },
  };
  return {
    clock,
    scheduled: () => scheduled,
    requests: () => requests,
    setAccess(next: AlarmAccess) {
      current = next;
      if (next !== "allowed") scheduled = [];
    },
  };
}
