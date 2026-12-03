import { purchasesUserId } from "@tastik/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { PurchaseFailedError } from "./plans.ts";
import { createRevenueCatPurchases } from "./revenuecat.ts";
import { accountOne, testPurchases } from "./testing.ts";

const store = vi.hoisted(() => ({
  calls: [] as unknown[],
  nextPurchase: undefined as unknown,
}));

vi.mock("react-native-purchases", () => {
  const offered = (identifier: string, packageType: string, priceString: string) => ({
    identifier,
    packageType,
    product: { priceString, introPrice: null },
  });
  class Purchases {
    static PACKAGE_TYPE = { ANNUAL: "ANNUAL", WEEKLY: "WEEKLY", MONTHLY: "MONTHLY" };
    static PURCHASES_ERROR_CODE = { PURCHASE_CANCELLED_ERROR: "1" };
    static configure(configuration: unknown) {
      store.calls.push({ configure: configuration });
    }
    static async logIn(user: string) {
      store.calls.push({ logIn: user });
    }
    static async getOfferings() {
      return {
        current: {
          availablePackages: [
            offered("$rc_weekly", "WEEKLY", "$0.99"),
            offered("$rc_monthly", "MONTHLY", "$4.99"),
            offered("$rc_annual", "ANNUAL", "$19.99"),
          ],
        },
      };
    }
    static async restorePurchases() {
      store.calls.push("restore");
      return {};
    }
    static async purchasePackage(rcPackage: { identifier: string }) {
      store.calls.push({ purchase: rcPackage.identifier });
      const outcome = store.nextPurchase;
      store.nextPurchase = undefined;
      if (outcome) throw outcome;
    }
  }
  return { default: Purchases };
});

beforeEach(() => {
  store.calls.length = 0;
});

const testStore = () => createRevenueCatPurchases("test_key", { allowTestStore: true });

describe("RevenueCat purchases on the phone, with the Test Store's offering", () => {
  testPurchases(testStore);

  test("reads each plan's price and trial from the offering and leaves out other periods", async () => {
    expect(await testStore().plans(accountOne)).toEqual([
      { id: "$rc_annual", period: "yearly", price: "$19.99", freeTrial: false },
      { id: "$rc_weekly", period: "weekly", price: "$0.99", freeTrial: false },
    ]);
  });

  test("buys as the account the server checks, and switches when the account changes", async () => {
    const purchases = testStore();
    await purchases.plans(accountOne);
    expect(await purchases.buy(accountOne, "$rc_annual")).toBe("bought");
    const accountTwo = purchasesUserId({
      account: { id: "account-two", email: "b@example.com", emailVerified: true },
    });
    await purchases.plans(accountTwo);
    expect(store.calls).toEqual([
      {
        configure: {
          apiKey: "test_key",
          appUserID: "account-one",
          dangerousSettings: { forceAllowTestStoreInReleaseBuilds: true },
        },
      },
      { purchase: "$rc_annual" },
      { logIn: "account-two" },
    ]);
  });

  test("restores as the account the server checks", async () => {
    await testStore().restore(accountOne);
    expect(store.calls).toEqual([
      {
        configure: {
          apiKey: "test_key",
          appUserID: "account-one",
          dangerousSettings: { forceAllowTestStoreInReleaseBuilds: true },
        },
      },
      "restore",
    ]);
  });

  test("lets the Test Store into a release build only when asked", async () => {
    await createRevenueCatPurchases("test_key", { allowTestStore: false }).plans(accountOne);
    expect(store.calls).toEqual([
      { configure: { apiKey: "test_key", appUserID: "account-one", dangerousSettings: undefined } },
    ]);
  });

  test("tells a cancelled purchase from a failed one", async () => {
    const purchases = testStore();
    await purchases.plans(accountOne);
    store.nextPurchase = { code: "1", message: "Purchase was cancelled." };
    expect(await purchases.buy(accountOne, "$rc_weekly")).toBe("cancelled");
    store.nextPurchase = { code: "2", message: "Store problem." };
    await expect(purchases.buy(accountOne, "$rc_weekly")).rejects.toBeInstanceOf(
      PurchaseFailedError,
    );
  });
});
