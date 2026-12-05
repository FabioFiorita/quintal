import type { FirstRun } from "./first-run.ts";

export interface DeviceStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const onboardedKey = "capshug-onboarded";

export function createDeviceFirstRun(storage: DeviceStorage): FirstRun {
  return {
    onboarded: async () => (await storage.getItem(onboardedKey)) === "yes",
    markOnboarded: () => storage.setItem(onboardedKey, "yes"),
    forget: () => storage.removeItem(onboardedKey),
  };
}
