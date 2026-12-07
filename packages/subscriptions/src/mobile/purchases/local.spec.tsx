import { describe, expect, test } from "vitest";
import { createLocalPurchases } from "./local.tsx";
import { accountOne, testPurchases } from "./testing.ts";

const labels = { yearly: "$19.99 a year", monthly: "$3.99 a month", restore: "Restore purchases" };

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ labels }).purchases);

  test("a sync gives the account what the store already holds, and nothing when it holds nothing", async () => {
    let given = 0;
    const local = createLocalPurchases({ labels, onBought: () => (given += 1) });
    await local.purchases.sync(accountOne);
    expect(given).toBe(0);
    local.storeHoldsPurchase();
    await local.purchases.sync(accountOne);
    expect(given).toBe(1);
  });
});
