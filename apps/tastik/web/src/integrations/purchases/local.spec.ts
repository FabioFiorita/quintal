import { describe, expect, test } from "vitest";
import { createLocalPurchases } from "./local.ts";
import { PurchaseFailedError } from "./plans.ts";
import { accountOne, testPurchases } from "./testing.ts";

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ locale: "en" }).purchases);

  test("prices the plans the way the site does, in each language", async () => {
    expect(await createLocalPurchases({ locale: "en" }).purchases.plans(accountOne)).toEqual([
      { id: "$rc_annual", period: "yearly", price: "$19.99", freeTrial: true },
      { id: "$rc_monthly", period: "monthly", price: "$2.99", freeTrial: false },
    ]);
    const [yearly, monthly] = await createLocalPurchases({ locale: "pt-BR" }).purchases.plans(
      accountOne,
    );
    expect(yearly?.price).toBe("R$ 79,90");
    expect(monthly?.price).toBe("R$ 12,90");
  });

  test("stands in for a purchase, a cancel and a failure", async () => {
    let subscribed = 0;
    const local = createLocalPurchases({ locale: "en", onBought: () => (subscribed += 1) });
    expect(await local.purchases.buy(accountOne, "$rc_annual")).toBe("bought");
    local.nextPurchase("cancelled");
    expect(await local.purchases.buy(accountOne, "$rc_monthly")).toBe("cancelled");
    local.nextPurchase("failed");
    await expect(local.purchases.buy(accountOne, "$rc_monthly")).rejects.toBeInstanceOf(
      PurchaseFailedError,
    );
    expect(local.read()).toEqual([{ user: accountOne, planId: "$rc_annual" }]);
    expect(subscribed).toBe(1);
  });
});
