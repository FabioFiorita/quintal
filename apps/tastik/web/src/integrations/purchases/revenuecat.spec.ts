import { describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { createRevenueCatPurchases } from "./revenuecat.ts";
import { accountOne, testPurchases } from "./testing.ts";

const testStoreKey = "test_XBakuIvlETSdgBuLJmKPMcWLUkQ";

async function testStore(shorter?: "monthly" | "weekly") {
  await commands.serveTestStore(shorter);
  return createRevenueCatPurchases(testStoreKey, {
    proxyURL: new URL("/__tastik_revenuecat", window.location.href).href,
  });
}

describe("RevenueCat purchases, with answers shaped like the Test Store's", () => {
  testPurchases(() => testStore());

  test("reads each plan's price and trial from the offering", async () => {
    const purchases = await testStore();
    expect(await purchases.plans(accountOne)).toEqual([
      { id: "$rc_annual", period: "yearly", price: "$19.99", freeTrial: false },
      { id: "$rc_monthly", period: "monthly", price: "$2.99", freeTrial: false },
    ]);
  });

  test("still offers the old weekly plan while the store serves it", async () => {
    const purchases = await testStore("weekly");
    expect(await purchases.plans(accountOne)).toEqual([
      { id: "$rc_annual", period: "yearly", price: "$19.99", freeTrial: false },
      { id: "$rc_weekly", period: "weekly", price: "$0.99", freeTrial: false },
    ]);
  });
});
