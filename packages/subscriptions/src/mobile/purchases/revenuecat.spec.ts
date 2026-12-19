import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { PaywallEvents, PaywallProps, Purchases } from "./purchases.ts";
import { createRevenueCatPurchases, startPurchases } from "./revenuecat.ts";
import { accountOne, accountTwo, testPurchases } from "./testing.ts";

const store = vi.hoisted(() => ({
  calls: [] as unknown[],
  starts: true,
  active: {} as Record<string, unknown>,
  delayedLogin: undefined as Promise<void> | undefined,
  offerings: {} as Record<string, { identifier: string }>,
}));

vi.mock("react-native-purchases", () => {
  class Purchases {
    static PACKAGE_TYPE = { ANNUAL: "ANNUAL", MONTHLY: "MONTHLY" };
    static configure(configuration: unknown) {
      store.calls.push({ configure: configuration });
    }
    static async logIn(user: string) {
      store.calls.push({ logIn: user });
      await store.delayedLogin;
    }
    static async isConfigured() {
      store.calls.push("isConfigured");
      return store.starts;
    }
    static async getOfferings() {
      store.calls.push("getOfferings");
      return { all: store.offerings };
    }
    static async restorePurchases() {
      store.calls.push("restorePurchases");
      return { entitlements: { active: store.active } };
    }
  }
  return { default: Purchases };
});

vi.mock("react-native-purchases-ui", () => ({
  default: { Paywall: function RevenueCatPaywall() {} },
  CustomVariableValue: { string: (value: string) => ({ type: "string", value }) },
}));

beforeEach(() => {
  store.calls.length = 0;
  store.starts = true;
  store.active = {};
  store.delayedLogin = undefined;
  store.offerings = { paywall_a_preview: { identifier: "paywall_a_preview" } };
  vi.stubGlobal("__DEV__", true);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const testStore = () => createRevenueCatPurchases("test_key", { allowTestStore: true });

interface StorePaywallProps {
  options?: { offering?: unknown; customVariables?: unknown };
  onPurchaseStarted: (event: { packageBeingPurchased: unknown }) => void;
  onPurchaseCompleted: () => void;
  onPurchaseError: () => void;
  onPurchaseCancelled: () => void;
  onRestoreStarted: () => void;
  onRestoreCompleted: (event: { customerInfo: unknown }) => void;
  onRestoreError: () => void;
}

function storePaywall(Paywall: Purchases["Paywall"], props: PaywallProps) {
  const render = Paywall as (props: PaywallProps) => { props: StorePaywallProps };
  return render(props).props;
}

function recorder() {
  const seen: unknown[] = [];
  const events: PaywallEvents = {
    onPurchaseStarted: (plan) => seen.push(["started", plan]),
    onPurchaseCompleted: (plan) => seen.push(["completed", plan]),
    onPurchaseFailed: () => seen.push(["failed"]),
    onPurchaseCancelled: () => seen.push(["cancelled"]),
    onRestoreStarted: () => seen.push(["restore started"]),
    onRestoreCompleted: () => seen.push(["restored"]),
    onNothingRestored: () => seen.push(["nothing restored"]),
    onRestoreFailed: () => seen.push(["restore failed"]),
  };
  return { seen, events };
}

const monthly = {
  packageBeingPurchased: { packageType: "MONTHLY", product: { introPrice: null } },
};

const restoredCustomer = (active: Record<string, unknown>) => ({
  customerInfo: { entitlements: { active } },
});

const annual = (introPrice: { price: number } | null) => ({
  packageBeingPurchased: { packageType: "ANNUAL", product: { introPrice } },
});

describe("RevenueCat purchases on the phone", () => {
  test("a delayed switch cannot finish under the next account's paywall", async () => {
    const purchases = testStore();
    await purchases.logIn(accountOne);
    const delay = Promise.withResolvers<void>();
    store.delayedLogin = delay.promise;
    const second = purchases.logIn(accountTwo);
    await expect.poll(() => store.calls.at(-1)).toEqual({ logIn: "account-two" });
    const back = purchases.logIn(accountOne);
    delay.resolve();
    await Promise.all([second, back]);
    expect(store.calls.at(-1)).toEqual({ logIn: "account-one" });
  });

  testPurchases(testStore);

  test("knows the buyer as the account the server checks, and switches when the account changes", async () => {
    const purchases = testStore();
    await purchases.logIn(accountOne);
    await purchases.logIn(accountOne);
    await purchases.logIn(accountTwo);
    await purchases.logIn(accountOne);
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
      { logIn: "account-one" },
    ]);
  });

  test("shows the paywall only once the native store has started", async () => {
    store.starts = false;
    await expect(testStore().logIn(accountOne)).rejects.toThrow("RevenueCat didn't start");
  });

  test("lets the Test Store into a release build only when asked", async () => {
    await createRevenueCatPurchases("test_key", { allowTestStore: false }).logIn(accountOne);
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
    paywall.onPurchaseStarted(monthly);
    paywall.onPurchaseCancelled();
    expect(seen).toEqual([
      ["started", { period: "yearly", freeTrial: true }],
      ["completed", { period: "yearly", freeTrial: true }],
      ["started", { period: "monthly", freeTrial: false }],
      ["failed"],
      ["started", { period: "monthly", freeTrial: false }],
      ["cancelled"],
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

  test("reports restores, and leaves out plans other than yearly and monthly", () => {
    const { seen, events } = recorder();
    const paywall = storePaywall(testStore().Paywall, events);
    paywall.onPurchaseStarted({
      packageBeingPurchased: { packageType: "LIFETIME", product: { introPrice: null } },
    });
    paywall.onRestoreStarted();
    paywall.onRestoreCompleted(restoredCustomer({ pro: { isActive: true } }));
    paywall.onRestoreStarted();
    paywall.onRestoreError();
    expect(seen).toEqual([
      ["restore started"],
      ["restored"],
      ["restore started"],
      ["restore failed"],
    ]);
  });

  test("a restore that finds no subscription is neither a purchase nor a restore, and the paywall hears nothing was restored", () => {
    const bought: string[] = [];
    const purchases = createRevenueCatPurchases("test_key", {
      allowTestStore: true,
      onBought: () => bought.push("bought"),
    });
    const { seen, events } = recorder();
    storePaywall(purchases.Paywall, events).onRestoreCompleted(restoredCustomer({}));
    expect(bought).toEqual([]);
    expect(seen).toEqual([["nothing restored"]]);
  });

  test("a restore outside the paywall asks for the account's own purchases, and tells the app what it found", async () => {
    const bought: string[] = [];
    const purchases = createRevenueCatPurchases("test_key", {
      allowTestStore: true,
      onBought: () => bought.push("bought"),
    });
    await purchases.logIn(accountTwo);
    store.active = { pro: { isActive: true } };
    await expect(purchases.restore(accountOne)).resolves.toBe(true);
    expect(store.calls.slice(-2)).toEqual([{ logIn: "account-one" }, "restorePurchases"]);
    expect(bought).toEqual(["bought"]);
  });

  test("tells the app about a store purchase, and about a restore that found a subscription", () => {
    const bought: string[] = [];
    const purchases = createRevenueCatPurchases("test_key", {
      allowTestStore: true,
      onBought: () => bought.push("bought"),
    });
    const { events } = recorder();
    const paywall = storePaywall(purchases.Paywall, events);
    paywall.onPurchaseStarted(monthly);
    paywall.onPurchaseCompleted();
    paywall.onRestoreCompleted(restoredCustomer({ pro: { isActive: true } }));
    expect(bought).toEqual(["bought", "bought"]);
  });

  test("fills the paywall's text with the values the app passes", () => {
    const { events } = recorder();
    const paywall = storePaywall(testStore().Paywall, {
      ...events,
      variables: { medicine: "Sinvastatina 20 mg" },
    });
    expect(paywall.options?.customVariables).toEqual({
      medicine: { type: "string", value: "Sinvastatina 20 mg" },
    });
  });

  test("a development build shows the preview offering it names, instead of the current one", async () => {
    const purchases = createRevenueCatPurchases("test_key", {
      allowTestStore: false,
      previewOffering: "paywall_a_preview",
    });
    await purchases.logIn(accountOne);
    const { events } = recorder();
    expect(storePaywall(purchases.Paywall, events).options?.offering).toEqual({
      identifier: "paywall_a_preview",
    });
  });

  test("a development build stops with a message when the preview offering doesn't exist", async () => {
    store.offerings = {};
    const purchases = createRevenueCatPurchases("test_key", {
      allowTestStore: false,
      previewOffering: "paywall_a_preview",
    });
    await expect(purchases.logIn(accountOne)).rejects.toThrow(
      "RevenueCat has no offering paywall_a_preview",
    );
  });

  test("a release build always shows the current offering", async () => {
    vi.stubGlobal("__DEV__", false);
    const purchases = createRevenueCatPurchases("test_key", {
      allowTestStore: false,
      previewOffering: "paywall_a_preview",
    });
    await purchases.logIn(accountOne);
    const { events } = recorder();
    expect(storePaywall(purchases.Paywall, events).options?.offering).toBeUndefined();
    expect(store.calls).not.toContain("getOfferings");
  });
});

describe("starting the store", () => {
  const unset = { name: "Example", allowTestStore: undefined, previewOffering: undefined };

  test("a build with no key sells from the development store, when it has one", () => {
    const local = createRevenueCatPurchases("test_key", { allowTestStore: true });
    const development = { purchases: () => local, onBought: () => {} };
    expect(startPurchases({ ...unset, key: " ", development })).toBe(local);
  });

  test("a release build with no key names the setting it needs", () => {
    expect(() => startPurchases({ ...unset, key: undefined })).toThrow(
      "Set EXPO_PUBLIC_REVENUECAT_KEY when building the Example app for release.",
    );
  });
});
