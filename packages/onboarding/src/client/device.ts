export interface DeviceStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
  removeItem(key: string): void | Promise<void>;
}

export interface OnboardingOnDevice {
  finished(): Promise<boolean>;
  finish(): Promise<void>;
  forget(): Promise<void>;
}

export function onboardingOnDevice(storage: DeviceStorage, flow: { id: string }) {
  const key = `onboarding.${flow.id}`;
  return {
    finished: async () => (await storage.getItem(key)) === "finished",
    finish: async () => {
      await storage.setItem(key, "finished");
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
