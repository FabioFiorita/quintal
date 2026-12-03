import { purchasesUserId } from "@tastik/client";
import { expect, test } from "vitest";
import type { Purchases } from "./plans.ts";

export const accountOne = purchasesUserId({
  account: { id: "account-one", email: "one@example.com", emailVerified: true },
});
const accountTwo = purchasesUserId({
  account: { id: "account-two", email: "two@example.com", emailVerified: true },
});

export function testPurchases(create: () => Purchases | Promise<Purchases>) {
  test("offers a yearly and a weekly plan with their prices, yearly first", async () => {
    const purchases = await create();
    const plans = await purchases.plans(accountOne);
    expect(plans.map((plan) => plan.period)).toEqual(["yearly", "weekly"]);
    for (const plan of plans) {
      expect(plan.id).not.toBe("");
      expect(plan.price).toMatch(/\d/);
      expect(typeof plan.freeTrial).toBe("boolean");
    }
  });

  test("restores the store's purchases for the signed-in account", async () => {
    const purchases = await create();
    await expect(purchases.restore(accountOne)).resolves.toBeUndefined();
  });

  test("offers the same plans after the account changes", async () => {
    const purchases = await create();
    const first = await purchases.plans(accountOne);
    expect(await purchases.plans(accountTwo)).toEqual(first);
  });
}
