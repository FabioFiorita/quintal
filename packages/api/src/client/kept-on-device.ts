import { useSyncExternalStore } from "react";

export interface DeviceStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

export interface KeptOnDevice<Value, Start = null> {
  readonly current: () => Value | Start | undefined;
  readonly saved: () => Promise<Value | Start>;
  readonly save: (value: Value) => Promise<void>;
  readonly forget: () => Promise<void>;
  readonly subscribe: (listener: () => void) => () => void;
}

export function keptOnDevice<Value, Start>(
  storage: DeviceStorage,
  key: string,
  {
    start,
    read,
    write = (value) => value,
  }: {
    readonly start: Start;
    readonly read: (saved: unknown) => Value | undefined;
    readonly write?: (value: Value) => unknown;
  },
): KeptOnDevice<Value, Start> {
  const listeners = new Set<() => void>();
  let value: Value | Start | undefined;
  let loading: Promise<Value | Start> | undefined;

  function parse(text: string | null) {
    if (text === null) return start;
    try {
      return read(JSON.parse(text)) ?? start;
    } catch {
      return start;
    }
  }

  function settle(next: Value | Start) {
    value = next;
    for (const listener of listeners) listener();
  }

  function saved() {
    if (value !== undefined) return Promise.resolve(value);
    loading ??= Promise.resolve()
      .then(() => storage.getItem(key))
      .then(parse, () => start)
      .then((found) => {
        if (value !== undefined) return value;
        settle(found);
        return found;
      });
    return loading;
  }

  async function change(next: Value | Start, keep: () => void | Promise<void>) {
    settle(next);
    try {
      await keep();
    } catch {
      return;
    }
  }

  return {
    current: () => value,
    saved,
    save: (next) => change(next, () => storage.setItem(key, JSON.stringify(write(next)))),
    forget: () => change(start, () => storage.removeItem(key)),
    subscribe: (listener) => {
      listeners.add(listener);
      void saved();
      return () => listeners.delete(listener);
    },
  };
}

export function useKeptOnDevice<Value, Start>(
  device: Pick<KeptOnDevice<Value, Start>, "current" | "subscribe">,
) {
  return useSyncExternalStore(device.subscribe, device.current, device.current);
}
