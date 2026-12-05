import { purchasesUserId } from "@capshug/client";
import { expect, test } from "vitest";
import type { Purchases } from "./plans.ts";

export const accountOne = purchasesUserId({
  account: { id: "account-one" },
});
export const accountTwo = purchasesUserId({
  account: { id: "account-two" },
});

export function testPurchases(create: () => Purchases | Promise<Purchases>) {
  test("learns the account before the paywall shows, and again when the account changes", async () => {
    const purchases = await create();
    await expect(purchases.identify(accountOne)).resolves.toBeUndefined();
    await expect(purchases.identify(accountOne)).resolves.toBeUndefined();
    await expect(purchases.identify(accountTwo)).resolves.toBeUndefined();
    expect(purchases.Paywall).toBeTypeOf("function");
  });
}
