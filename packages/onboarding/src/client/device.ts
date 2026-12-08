import type { z } from "zod";
import { savedJourneySchema, type SavedJourney } from "../contracts/flow.ts";

export interface DeviceStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

export interface KeptOnDevice<Value> {
  readonly current: () => Value | null | undefined;
  readonly saved: () => Promise<Value | null>;
  readonly save: (value: Value) => Promise<void>;
  readonly forget: () => Promise<void>;
  readonly subscribe: (listener: () => void) => () => void;
}

export interface OnboardingOnDevice extends KeptOnDevice<SavedJourney> {
  readonly flow: string;
}

export function keptOnDevice<Schema extends z.ZodType>(
  storage: DeviceStorage,
  key: string,
  schema: Schema,
): KeptOnDevice<z.input<Schema>> {
  type Value = z.input<Schema>;
  const listeners = new Set<() => void>();
  let value: Value | null | undefined;
  let loading: Promise<Value | null> | undefined;

  function parse(text: string | null): Value | null {
    if (text === null) return null;
    try {
      const read: unknown = JSON.parse(text);
      return schema.safeParse(read).success ? (read as Value) : null;
    } catch {
      return null;
    }
  }

  function settle(next: Value | null) {
    value = next;
    for (const listener of listeners) listener();
  }

  function saved() {
    if (value !== undefined) return Promise.resolve(value);
    loading ??= Promise.resolve()
      .then(() => storage.getItem(key))
      .then(parse, () => null)
      .then((read) => {
        if (value === undefined) settle(read);
        return value ?? null;
      });
    return loading;
  }

  async function keep(write: () => void | Promise<void>) {
    try {
      await write();
    } catch {
      return;
    }
  }

  return {
    current: () => value,
    saved,
    save: (next) => {
      const checked = schema.safeParse(next);
      if (!checked.success) return Promise.reject(checked.error);
      settle(next);
      return keep(() => storage.setItem(key, JSON.stringify(next)));
    },
    forget: () => {
      settle(null);
      return keep(() => storage.removeItem(key));
    },
    subscribe: (listener) => {
      listeners.add(listener);
      void saved();
      return () => listeners.delete(listener);
    },
  };
}

export function onboardingOnDevice(
  storage: DeviceStorage,
  flow: { id: string },
): OnboardingOnDevice {
  return {
    flow: flow.id,
    ...keptOnDevice(storage, `onboarding.${flow.id}`, savedJourneySchema),
  };
}

export function memoryStorage(): DeviceStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}
