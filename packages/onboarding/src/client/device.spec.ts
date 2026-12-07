import { expect, test } from "vitest";
import { memoryStorage, onboardingOnDevice } from "./index.ts";

const atAccount = { step: "save_list", answers: { goal: ["packing"] }, method: "apple" } as const;

test("keeps where this device left a flow, for that flow only", async () => {
  const storage = memoryStorage();
  const first = onboardingOnDevice(storage, { id: "first_run" });
  const other = onboardingOnDevice(storage, { id: "other_run" });
  expect(await first.saved()).toBeNull();
  await first.save(atAccount);
  expect(await first.saved()).toEqual(atAccount);
  expect(await onboardingOnDevice(storage, { id: "first_run" }).saved()).toEqual(atAccount);
  expect(await other.saved()).toBeNull();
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
  await device.save(atAccount);
  expect(await device.saved()).toEqual(atAccount);
});

test("forgets a flow, so the next person starts fresh, and keeps other flows", async () => {
  const storage = memoryStorage();
  const first = onboardingOnDevice(storage, { id: "first_run" });
  const other = onboardingOnDevice(storage, { id: "other_run" });
  await first.save(atAccount);
  await other.save(atAccount);
  await first.forget();
  expect(await first.saved()).toBeNull();
  expect(await other.saved()).toEqual(atAccount);
});

test("reads what an earlier version kept, a bare finished mark, as nothing to resume", async () => {
  const storage = memoryStorage();
  storage.setItem("onboarding.first_run", "finished");
  expect(await onboardingOnDevice(storage, { id: "first_run" }).saved()).toBeNull();
});
