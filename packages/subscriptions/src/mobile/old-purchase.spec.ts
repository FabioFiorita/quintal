import { describe, expect, test } from "vitest";
import type { Subscription } from "../contracts/schemas.ts";
import { checkOldPurchase, oldPurchaseOnDevice } from "./old-purchase.ts";

function memoryStorage() {
  const saved = new Map<string, string>();
  return {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
}

const none: Subscription = { active: false, expiresAt: null };
const forGood: Subscription = { active: true, expiresAt: null };

function phone({ before, after }: { before: Subscription; after: Subscription }) {
  const device = oldPurchaseOnDevice(memoryStorage(), "app");
  const calls: string[] = [];
  let synced = false;
  const check = (returning: boolean) =>
    checkOldPurchase({
      account: "account-one",
      returning,
      device,
      subscription: async () => {
        calls.push("subscription");
        return synced ? after : before;
      },
      sync: async () => {
        calls.push("sync");
        synced = true;
      },
    });
  return { device, calls, check };
}

describe("the old app's purchase, checked once per account on this phone", () => {
  test("an old buyer's purchase comes over once, and says so until it is acknowledged", async () => {
    const { device, calls, check } = phone({ before: none, after: forGood });
    expect(await check(true)).toEqual({ carriedOver: true });
    expect(calls).toEqual(["subscription", "sync", "subscription"]);
    expect(await check(true)).toEqual({ carriedOver: true });
    expect(await check(false)).toEqual({ carriedOver: true });
    await device.acknowledge("account-one");
    expect(await check(true)).toEqual({ carriedOver: false });
    expect(calls).toEqual(["subscription", "sync", "subscription"]);
  });

  test("someone who never bought it is synced once and gets nothing", async () => {
    const { calls, check } = phone({ before: none, after: none });
    expect(await check(true)).toEqual({ carriedOver: false });
    expect(await check(true)).toEqual({ carriedOver: false });
    expect(calls).toEqual(["subscription", "sync", "subscription"]);
  });

  test("an account that is already subscribed is never synced", async () => {
    const { calls, check } = phone({ before: forGood, after: forGood });
    expect(await check(true)).toEqual({ carriedOver: false });
    expect(await check(true)).toEqual({ carriedOver: false });
    expect(calls).toEqual(["subscription"]);
  });

  test("a phone without the old app's data never syncs", async () => {
    const { calls, check } = phone({ before: none, after: forGood });
    expect(await check(false)).toEqual({ carriedOver: false });
    expect(calls).toEqual([]);
  });

  test("a sync that fails is tried again on the next check", async () => {
    const device = oldPurchaseOnDevice(memoryStorage(), "app");
    let attempts = 0;
    const check = () =>
      checkOldPurchase({
        account: "account-one",
        returning: true,
        device,
        subscription: async () => (attempts > 1 ? forGood : none),
        sync: async () => {
          attempts += 1;
          if (attempts === 1) throw new TypeError("Network request failed");
        },
      });
    await expect(check()).rejects.toThrow("Network request failed");
    expect(await check()).toEqual({ carriedOver: true });
  });

  test("each account on the phone is checked on its own", async () => {
    const device = oldPurchaseOnDevice(memoryStorage(), "app");
    const calls: string[] = [];
    for (const account of ["account-one", "account-two"]) {
      await checkOldPurchase({
        account,
        returning: true,
        device,
        subscription: async () => none,
        sync: async () => void calls.push(account),
      });
    }
    expect(calls).toEqual(["account-one", "account-two"]);
  });
});
