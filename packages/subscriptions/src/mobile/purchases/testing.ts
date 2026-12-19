import { purchasesUserId } from "../../client/purchases-user.ts";
import { expect, test } from "vitest";
import type { Purchases } from "./purchases.ts";

export const accountOne = purchasesUserId({
  account: { id: "account-one" },
});
export const accountTwo = purchasesUserId({
  account: { id: "account-two" },
});

export function testPurchases(create: () => Purchases | Promise<Purchases>) {
  test("learns the account before the paywall shows, and again when the account changes", async () => {
    const purchases = await create();
    await expect(purchases.logIn(accountOne)).resolves.toBeUndefined();
    await expect(purchases.logIn(accountOne)).resolves.toBeUndefined();
    await expect(purchases.logIn(accountTwo)).resolves.toBeUndefined();
    expect(purchases.Paywall).toBeTypeOf("function");
  });

  test("finds nothing to restore for an account the store doesn't know", async () => {
    await expect((await create()).restore(accountOne)).resolves.toBe(false);
  });
}
