import { describe, expect, test } from "vitest";
import { createLocalPurchases } from "./local.tsx";
import { accountOne, testPurchases } from "./testing.ts";

const labels = { yearly: "$19.99 a year", monthly: "$3.99 a month", restore: "Restore purchases" };

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ labels }).purchases);

  test("restores the purchase the store holds", async () => {
    const bought: string[] = [];
    const local = createLocalPurchases({ labels, onBought: () => bought.push("bought") });
    local.storeHoldsPurchase();
    local.nextRestore("failed");
    await expect(local.purchases.restore(accountOne)).rejects.toThrow();
    expect(bought).toEqual([]);
    await expect(local.purchases.restore(accountOne)).resolves.toBe(true);
    expect(bought).toEqual(["bought"]);
  });
});
