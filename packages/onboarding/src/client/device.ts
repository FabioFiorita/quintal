import { savedJourneySchema, type SavedJourney } from "../contracts/flow.ts";

export interface DeviceStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

/**
 * Where this device left the first run: the step, the answers and the way the person chose to
 * sign in. It stays on the device and never goes to the server or to analytics.
 */
export interface OnboardingOnDevice {
  readonly flow: string;
  saved(): Promise<SavedJourney | null>;
  save(journey: SavedJourney): Promise<void>;
  forget(): Promise<void>;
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

export function onboardingOnDevice(storage: DeviceStorage, flow: { id: string }) {
  const key = `onboarding.${flow.id}`;
  return {
    flow: flow.id,
    saved: async () => parse(await storage.getItem(key)),
    save: async (journey) => {
      await storage.setItem(key, JSON.stringify(journey));
    },
    forget: async () => {
      await storage.removeItem(key);
    },
  } satisfies OnboardingOnDevice;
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
