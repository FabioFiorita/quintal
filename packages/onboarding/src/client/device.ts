import { savedJourneySchema, type SavedJourney } from "../contracts/flow.ts";

export interface DeviceStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

export interface OnboardingOnDevice {
  readonly flow: string;
  readonly current: () => SavedJourney | null | undefined;
  readonly saved: () => Promise<SavedJourney | null>;
  readonly save: (journey: SavedJourney) => Promise<void>;
  readonly forget: () => Promise<void>;
  readonly subscribe: (listener: () => void) => () => void;
}

function parse(text: string | null) {
  if (text === null) return null;
  try {
    const saved = savedJourneySchema.safeParse(JSON.parse(text));
    return saved.success ? saved.data : null;
  } catch {
    return null;
  }
}

export function onboardingOnDevice(
  storage: DeviceStorage,
  flow: { id: string },
): OnboardingOnDevice {
  const key = `onboarding.${flow.id}`;
  const listeners = new Set<() => void>();
  let journey: SavedJourney | null | undefined;
  let loading: Promise<SavedJourney | null> | undefined;

  function settle(next: SavedJourney | null) {
    journey = next;
    for (const listener of listeners) listener();
  }

  function saved() {
    if (journey !== undefined) return Promise.resolve(journey);
    loading ??= Promise.resolve()
      .then(() => storage.getItem(key))
      .then(parse, () => null)
      .then((read) => {
        if (journey === undefined) settle(read);
        return journey ?? null;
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
    flow: flow.id,
    current: () => journey,
    saved,
    save: (next) => {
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
