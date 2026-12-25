import { purchasesUserId, type PurchasesUserId } from "@tastik/client";
import { expect, onTestFinished, test } from "vitest";
import type { PaywallInPage } from "./paywall.ts";

export const accountOne = purchasesUserId({
  account: { id: "account-one" },
});
export const accountTwo = purchasesUserId({
  account: { id: "account-two" },
});

export function presentIn(purchases: PaywallInPage, user: PurchasesUserId, list: string) {
  const target = document.createElement("div");
  document.body.append(target);
  onTestFinished(() => target.remove());
  const outcome = purchases.presentPaywall({
    user,
    target,
    list,
    onPurchaseStarted: () => {},
    onPurchaseFailed: () => {},
  });
  outcome.catch(() => {});
  return { target, outcome };
}

export function testPurchases(create: () => PaywallInPage | Promise<PaywallInPage>) {
  test("presents the paywall in the element it's given, naming the person's list", async () => {
    const { target } = presentIn(await create(), accountOne, "Weekend in Lisbon");
    await expect.poll(() => target.textContent).toContain("Weekend in Lisbon");
  });

  test("presents it again when the account changes", async () => {
    const purchases = await create();
    const first = presentIn(purchases, accountOne, "Groceries");
    await expect.poll(() => first.target.textContent).toContain("Groceries");
    const second = presentIn(purchases, accountTwo, "Packing");
    await expect.poll(() => second.target.textContent).toContain("Packing");
  });
}
