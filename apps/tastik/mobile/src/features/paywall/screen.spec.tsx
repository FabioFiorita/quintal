import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { createLocalPurchases } from "../../integrations/purchases/local.tsx";
import { testPurchases } from "../../integrations/purchases/testing.ts";
import { PaywallScreen } from "./screen.tsx";

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ locale: "en" }).purchases);
});

describe("the paywall on the phone", () => {
  const { show } = useTestScreen();

  test("buying the yearly plan subscribes the account and records the funnel", async () => {
    const { client, analytics, purchases } = await show(<PaywallScreen />, { subscribed: false });
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(purchases.read()).toEqual([{ user: "local-1", period: "yearly" }]);
    await expect
      .poll(() => analytics.read().filter(({ event }) => event !== "screen_viewed"))
      .toEqual([
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      ]);
  });

  test("restoring a purchase the store holds subscribes the account", async () => {
    const { client, analytics, purchases } = await show(<PaywallScreen />, { subscribed: false });
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tastik couldn't restore your purchases. Try again.");
    purchases.storeHoldsPurchase();
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(analytics.read()).toContainEqual({ event: "purchases_restored", properties: {} });
  });

  test("says when a purchase fails, and Check again says when nothing is there yet", async () => {
    const { purchases, analytics } = await show(<PaywallScreen />, { subscribed: false });
    purchases.nextPurchase("failed");
    await page.getByRole("button", { name: "$0.99 a week" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("The purchase didn't go through. Try again.");
    await page.getByRole("button", { name: "Already subscribed? Check again" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Tastik doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
      );
    expect(analytics.read()).toContainEqual({
      event: "subscription_checked",
      properties: { active: false },
    });
  });

  test("speaks Portuguese, in reais", async () => {
    await show(<PaywallScreen />, { subscribed: false, locale: "pt-BR" });
    await expect
      .element(page.getByRole("button", { name: "R$ 129,90 por ano, primeira semana grátis" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Já assinou? Verificar de novo" }))
      .toBeVisible();
  });
});
