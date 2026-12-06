import { describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { createRevenueCatPurchases } from "./revenuecat.ts";
import { accountOne, testPurchases } from "./testing.ts";

const testStoreKey = "test_XBakuIvlETSdgBuLJmKPMcWLUkQ";

async function testStore() {
  await commands.serveTestStore();
  return createRevenueCatPurchases(testStoreKey, {
    proxyURL: new URL("/__tastik_revenuecat", window.location.href).href,
  });
}

describe("RevenueCat purchases, with answers shaped like the Test Store's", () => {
  testPurchases(() => testStore());

  test("reads each plan's price and trial from the offering", async () => {
    const purchases = await testStore();
    expect(await purchases.plans(accountOne)).toEqual([
      { id: "$rc_annual", period: "yearly", price: "$14.99", freeTrial: false },
      { id: "$rc_monthly", period: "monthly", price: "$2.99", freeTrial: false },
    ]);
  });
});
