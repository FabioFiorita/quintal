import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import SubscribeRoute from "../../app/subscribe.tsx";
import { createLocalPurchases } from "../../integrations/purchases/local.tsx";
import { testPurchases } from "../../integrations/purchases/testing.ts";
import { useTestScreen } from "../../testing/screen.tsx";

describe("local purchases", () => {
  testPurchases(() => createLocalPurchases({ locale: "en" }).purchases);
});

const funnel = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event !== "screen_viewed");

describe("Capshug's paywall on the phone", () => {
  const { show } = useTestScreen();

  test("SUB-1, SUB-2 and SUB-11: the yearly plan starts with a free week, and buying it subscribes this account", async () => {
    const { client, analytics, purchases } = await show(<SubscribeRoute />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$5.99 a month" })).toBeVisible();
    await page.getByRole("button", { name: "$39.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    const account = (await client.session())?.account.id;
    expect(purchases.read()).toEqual([{ user: account, period: "yearly" }]);
    await expect
      .poll(() => funnel(analytics.read()))
      .toEqual([
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      ]);
  });

  test("SUB-3: the monthly plan has no trial", async () => {
    const { client, analytics } = await show(<SubscribeRoute />, { subscribed: false });
    await page.getByRole("button", { name: "$5.99 a month" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(funnel(analytics.read())).toContainEqual({
      event: "purchase_completed",
      properties: { period: "monthly", free_trial: false },
    });
  });

  test("SUB-6: Restore brings back a purchase the store holds, and says when there's none", async () => {
    const { client, analytics, purchases } = await show(<SubscribeRoute />, {
      subscribed: false,
    });
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Capshug couldn't restore your purchases. Try again.");
    purchases.storeHoldsPurchase();
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(analytics.read()).toContainEqual({ event: "purchases_restored", properties: {} });
  });

  test("SUB-7: Check again finds a subscription bought on another device", async () => {
    const { client, analytics, purchases } = await show(<SubscribeRoute />, {
      subscribed: false,
    });
    purchases.nextPurchase("failed");
    await page.getByRole("button", { name: "$5.99 a month" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("The purchase didn't go through. Try again.");
    const checkAgain = page.getByRole("link", { name: "Already subscribed? Check again" });
    await checkAgain.click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Capshug doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
      );
    client.subscribe();
    await checkAgain.click();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    expect(funnel(analytics.read())).toEqual([
      { event: "purchase_started", properties: { period: "monthly" } },
      { event: "subscription_checked", properties: { active: false } },
      { event: "subscription_checked", properties: { active: true } },
    ]);
  });

  test("opens Account, where people can sign out instead of subscribing", async () => {
    await show(<SubscribeRoute />, { subscribed: false });
    await page.getByRole("button", { name: "Account" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("opened as a sheet over the app, leaves the top-left corner to the sheet's close button", async () => {
    setRouterHistory({ canGoBack: true });
    await show(<SubscribeRoute />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$5.99 a month" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Account" })).not.toBeInTheDocument();
  });

  test("speaks Portuguese, in reais", async () => {
    await show(<SubscribeRoute />, { subscribed: false, locale: "pt-BR" });
    await expect
      .element(page.getByRole("button", { name: "R$ 149,90 por ano, primeira semana grátis" }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "R$ 19,90 por mês" })).toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Já assinou? Verificar de novo" }))
      .toBeVisible();
  });
});
