import { beforeEach, describe, expect, test, vi } from "vitest";
import type { PaywallEvents, Purchases } from "./plans.ts";
import { createRevenueCatPurchases } from "./revenuecat.ts";
import { accountOne, accountTwo, testPurchases } from "./testing.ts";

const store = vi.hoisted(() => ({ calls: [] as unknown[], starts: true }));

vi.mock("react-native-purchases", () => {
  class Purchases {
    static PACKAGE_TYPE = { ANNUAL: "ANNUAL", WEEKLY: "WEEKLY", MONTHLY: "MONTHLY" };
    static configure(configuration: unknown) {
      store.calls.push({ configure: configuration });
    }
    static async logIn(user: string) {
      store.calls.push({ logIn: user });
    }
    static async isConfigured() {
      store.calls.push("isConfigured");
      return store.starts;
    }
  }
  return { default: Purchases };
});

vi.mock("react-native-purchases-ui", () => ({
  default: { Paywall: function RevenueCatPaywall() {} },
}));

beforeEach(() => {
  store.calls.length = 0;
  store.starts = true;
});

const testStore = () => createRevenueCatPurchases("test_key", { allowTestStore: true });

interface StorePaywallProps {
  onPurchaseStarted: (event: { packageBeingPurchased: unknown }) => void;
  onPurchaseCompleted: () => void;
  onPurchaseError: () => void;
  onRestoreCompleted: () => void;
  onRestoreError: () => void;
}

function storePaywall(Paywall: Purchases["Paywall"], events: PaywallEvents) {
  const render = Paywall as (events: PaywallEvents) => { props: StorePaywallProps };
  return render(events).props;
}

function recorder() {
  const seen: unknown[] = [];
  const events: PaywallEvents = {
    onPurchaseStarted: (plan) => seen.push(["started", plan]),
    onPurchaseCompleted: (plan) => seen.push(["completed", plan]),
    onPurchaseFailed: () => seen.push(["failed"]),
    onRestoreCompleted: () => seen.push(["restored"]),
    onRestoreFailed: () => seen.push(["restore failed"]),
  };
  return { seen, events };
}

const monthly = {
  packageBeingPurchased: { packageType: "MONTHLY", product: { introPrice: null } },
};

const annual = (introPrice: { price: number } | null) => ({
  packageBeingPurchased: { packageType: "ANNUAL", product: { introPrice } },
});

describe("RevenueCat purchases on the phone", () => {
  testPurchases(testStore);

  test("knows the buyer as the account the server checks, and switches when the account changes", async () => {
    const purchases = testStore();
    await purchases.identify(accountOne);
    await purchases.identify(accountOne);
    await purchases.identify(accountTwo);
    expect(store.calls).toEqual([
      {
        configure: {
          apiKey: "test_key",
          appUserID: "account-one",
          dangerousSettings: { forceAllowTestStoreInReleaseBuilds: true },
        },
      },
      "isConfigured",
      { logIn: "account-two" },
    ]);
  });

  test("shows the paywall only once the native store has started", async () => {
    store.starts = false;
    await expect(testStore().identify(accountOne)).rejects.toThrow("RevenueCat didn't start");
  });

  test("lets the Test Store into a release build only when asked", async () => {
    await createRevenueCatPurchases("test_key", { allowTestStore: false }).identify(accountOne);
    expect(store.calls).toEqual([
      { configure: { apiKey: "test_key", appUserID: "account-one", dangerousSettings: undefined } },
      "isConfigured",
    ]);
  });

  test("reports the plan and its free trial from RevenueCat's paywall", () => {
    const { seen, events } = recorder();
    const paywall = storePaywall(testStore().Paywall, events);
    paywall.onPurchaseStarted(annual({ price: 0 }));
    paywall.onPurchaseCompleted();
    paywall.onPurchaseStarted(monthly);
    paywall.onPurchaseError();
    expect(seen).toEqual([
      ["started", { period: "yearly", freeTrial: true }],
      ["completed", { period: "yearly", freeTrial: true }],
      ["started", { period: "monthly", freeTrial: false }],
      ["failed"],
    ]);
  });

  test("a monthly purchase completes, so the paywall asks the server again", () => {
    const { seen, events } = recorder();
    const paywall = storePaywall(testStore().Paywall, events);
    paywall.onPurchaseStarted(monthly);
    paywall.onPurchaseCompleted();
    expect(seen).toEqual([
      ["started", { period: "monthly", freeTrial: false }],
      ["completed", { period: "monthly", freeTrial: false }],
    ]);
  });

  test("still completes a weekly purchase while the store offers the old weekly plan", () => {
    const { seen, events } = recorder();
    const paywall = storePaywall(testStore().Paywall, events);
    paywall.onPurchaseStarted({
      packageBeingPurchased: { packageType: "WEEKLY", product: { introPrice: null } },
    });
    paywall.onPurchaseCompleted();
    expect(seen).toEqual([
      ["started", { period: "weekly", freeTrial: false }],
      ["completed", { period: "weekly", freeTrial: false }],
    ]);
  });

  test("reports restores, and leaves out plans Capshug doesn't sell", () => {
    const { seen, events } = recorder();
    const paywall = storePaywall(testStore().Paywall, events);
    paywall.onPurchaseStarted({
      packageBeingPurchased: { packageType: "LIFETIME", product: { introPrice: null } },
    });
    paywall.onRestoreCompleted();
    paywall.onRestoreError();
    expect(seen).toEqual([["restored"], ["restore failed"]]);
  });
});
