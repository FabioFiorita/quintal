import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { createLocalPurchases } from "./local.ts";
import { accountOne, presentIn, testPurchases } from "./testing.ts";

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ locale: "en" }).purchases);

  test("prices the plans the way the site does, in each language", async () => {
    presentIn(createLocalPurchases({ locale: "en" }).purchases, accountOne, "Groceries");
    await expect.element(page.getByText("$14.99 a year, first week free")).toBeVisible();
    await expect.element(page.getByText("$2.99 a month")).toBeVisible();
    presentIn(createLocalPurchases({ locale: "pt-BR" }).purchases, accountOne, "Mercado");
    await expect.element(page.getByText("R$ 59,90 por ano, primeira semana grátis")).toBeVisible();
    await expect.element(page.getByText("R$ 14,90 por mês")).toBeVisible();
  });

  test("stands in for a purchase, one that fails, and a paywall that can't load", async () => {
    let subscribed = 0;
    let failed = 0;
    const local = createLocalPurchases({ locale: "en", onBought: () => (subscribed += 1) });
    const started: string[] = [];
    const target = document.createElement("div");
    document.body.append(target);
    const bought = local.purchases.presentPaywall({
      user: accountOne,
      target,
      list: "Groceries",
      onPurchaseStarted: (plan) => started.push(plan.period),
      onPurchaseFailed: () => (failed += 1),
    });
    const monthly = page
      .getByRole("listitem")
      .filter({ hasText: "a month" })
      .getByRole("button", { name: "Subscribe" });
    local.failNextPurchase();
    await monthly.click();
    expect(failed).toBe(1);
    expect(local.read()).toEqual([]);
    await monthly.click();
    expect(await bought).toEqual({ period: "monthly", freeTrial: false });
    expect(started).toEqual(["monthly", "monthly"]);
    expect(failed).toBe(1);
    expect(local.read()).toEqual([{ user: accountOne, planId: "$rc_monthly" }]);
    expect(subscribed).toBe(1);
    target.remove();
    local.failNextPaywall();
    await expect(
      local.purchases.presentPaywall({
        user: accountOne,
        target,
        list: "Groceries",
        onPurchaseStarted: () => {},
        onPurchaseFailed: () => {},
      }),
    ).rejects.toThrow();
  });
});
