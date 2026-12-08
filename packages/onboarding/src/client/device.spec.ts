import { QueryClient } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { forgetJourneyOnSignOut, memoryStorage, onboardingOnDevice } from "./index.ts";

const atAccount = { step: "save_list", answers: { goal: ["packing"] }, method: "apple" } as const;

function ana(emailVerified: boolean) {
  return {
    account: {
      id: "ana",
      email: "ana@example.com",
      name: "",
      emailVerified,
      twoFactorEnabled: false,
    },
  };
}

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
  void storage.setItem("onboarding.first_run", "finished");
  expect(await onboardingOnDevice(storage, { id: "first_run" }).saved()).toBeNull();
});

test("tells screens where the device left off once read, and at once after each change", async () => {
  const storage = memoryStorage();
  await onboardingOnDevice(storage, { id: "first_run" }).save(atAccount);
  const device = onboardingOnDevice(storage, { id: "first_run" });
  const seen: unknown[] = [];
  device.subscribe(() => seen.push(device.current()));
  expect(device.current()).toBeUndefined();
  await device.saved();
  await device.forget();
  expect(seen).toEqual([atAccount, null]);
});

test("forgets the first run when the device signs out, so the next person starts fresh", async () => {
  const queryClient = new QueryClient();
  const sessionKey = ["app", "session"];
  const device = onboardingOnDevice(memoryStorage(), { id: "first_run" });
  forgetJourneyOnSignOut(queryClient, sessionKey, device);

  await device.save(atAccount);
  queryClient.setQueryData(sessionKey, ana(true));
  expect(await device.saved()).toEqual(atAccount);

  queryClient.setQueryData(sessionKey, null);
  expect(await device.saved()).toBeNull();
});

test("keeps the first run when someone signs in, which finishes its account step", async () => {
  const queryClient = new QueryClient();
  const sessionKey = ["app", "session"];
  queryClient.setQueryData(sessionKey, null);
  const device = onboardingOnDevice(memoryStorage(), { id: "first_run" });
  forgetJourneyOnSignOut(queryClient, sessionKey, device);
  await device.save(atAccount);
  queryClient.setQueryData(sessionKey, ana(true));
  expect(await device.saved()).toEqual(atAccount);
});

test("keeps the first run when an account that was never confirmed signs out, so a mistyped email can be changed", async () => {
  const queryClient = new QueryClient();
  const sessionKey = ["app", "session"];
  const device = onboardingOnDevice(memoryStorage(), { id: "first_run" });
  forgetJourneyOnSignOut(queryClient, sessionKey, device);

  await device.save(atAccount);
  queryClient.setQueryData(sessionKey, ana(false));
  queryClient.setQueryData(sessionKey, null);
  expect(await device.saved()).toEqual(atAccount);
});
