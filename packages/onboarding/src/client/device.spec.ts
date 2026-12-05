import { expect, test } from "vitest";
import { memoryStorage, onboardingOnDevice } from "./index.ts";

test("remembers on this device that a flow was finished, for that flow only", async () => {
  const storage = memoryStorage();
  const first = onboardingOnDevice(storage, { id: "first_run" });
  const other = onboardingOnDevice(storage, { id: "other_run" });
  expect(await first.finished()).toBe(false);
  await first.finish();
  expect(await first.finished()).toBe(true);
  expect(await onboardingOnDevice(storage, { id: "first_run" }).finished()).toBe(true);
  expect(await other.finished()).toBe(false);
});

test("works with storage that answers later, like the phone's", async () => {
  const values = new Map<string, string>();
  const later = {
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: async (key: string) => {
      values.delete(key);
    },
  };
  const device = onboardingOnDevice(later, { id: "first_run" });
  await device.finish();
  expect(await device.finished()).toBe(true);
});

test("forgets a finished flow, so the device shows it again, and keeps other flows", async () => {
  const storage = memoryStorage();
  const first = onboardingOnDevice(storage, { id: "first_run" });
  const other = onboardingOnDevice(storage, { id: "other_run" });
  await first.finish();
  await other.finish();
  await first.forget();
  expect(await first.finished()).toBe(false);
  expect(await other.finished()).toBe(true);
});
