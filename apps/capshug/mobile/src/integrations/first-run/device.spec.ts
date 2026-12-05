import { describe, expect, test } from "vitest";
import { createDeviceFirstRun, type DeviceStorage } from "./device.ts";
import { testFirstRun } from "./testing.ts";

function memoryStorage(): DeviceStorage & { saved: Map<string, string> } {
  const saved = new Map<string, string>();
  return {
    saved,
    getItem: async (key) => saved.get(key) ?? null,
    setItem: async (key, value) => {
      saved.set(key, value);
    },
    removeItem: async (key) => {
      saved.delete(key);
    },
  };
}

describe("first run on the device", () => {
  testFirstRun(() => createDeviceFirstRun(memoryStorage()));

  test("keeps only that onboarding was shown, across launches", async () => {
    const storage = memoryStorage();
    await createDeviceFirstRun(storage).markOnboarded();
    await expect(createDeviceFirstRun(storage).onboarded()).resolves.toBe(true);
    expect([...storage.saved]).toEqual([["capshug-onboarded", "yes"]]);
  });

  test("keeps the acknowledged AI notice across launches", async () => {
    const storage = memoryStorage();
    await createDeviceFirstRun(storage).markAiNoticeSeen();
    await expect(createDeviceFirstRun(storage).aiNoticeSeen()).resolves.toBe(true);
    expect([...storage.saved]).toEqual([["capshug-ai-notice-seen", "yes"]]);
  });
});
