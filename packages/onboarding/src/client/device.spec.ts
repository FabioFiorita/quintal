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
  };
  const device = onboardingOnDevice(later, { id: "first_run" });
  await device.finish();
  expect(await device.finished()).toBe(true);
});
