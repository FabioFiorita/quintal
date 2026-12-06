import { purchasesUserId } from "@tastik/client";
import { expect, test } from "vitest";
import type { Purchases } from "./plans.ts";

export const accountOne = purchasesUserId({
  account: { id: "account-one" },
});
const accountTwo = purchasesUserId({
  account: { id: "account-two" },
});

export function testPurchases(create: () => Purchases | Promise<Purchases>) {
  test("offers a yearly and a monthly plan with their prices, yearly first", async () => {
    const purchases = await create();
    const plans = await purchases.plans(accountOne);
    expect(plans.map((plan) => plan.period)).toEqual(["yearly", "monthly"]);
    for (const plan of plans) {
      expect(plan.id).not.toBe("");
      expect(plan.price).toMatch(/\d/);
      expect(typeof plan.freeTrial).toBe("boolean");
    }
  });

  test("offers the same plans after the account changes", async () => {
    const purchases = await create();
    const first = await purchases.plans(accountOne);
    expect(await purchases.plans(accountTwo)).toEqual(first);
  });
}
