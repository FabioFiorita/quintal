import {
  routerNavigations,
  routerPosition,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import SubscribeRoute from "../../app/subscribe.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { paywallRoute } from "../../ui/index.ts";

const headerBar = () => paywallRoute(routerPosition(), {}).headerShown !== false;

const funnel = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event !== "screen_viewed");

describe("Capshug's paywall on the phone", () => {
  const { show } = useTestScreen();

  test("SUB-1, SUB-2 and SUB-11: the yearly plan starts with a free week, and buying it subscribes this account", async () => {
    const { client, analytics, purchases } = await show(<SubscribeRoute />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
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

  test("SUB-6: Restore brings back a purchase the store holds, and says when there's none", async () => {
    const { client, analytics, purchases } = await show(<SubscribeRoute />, {
      subscribed: false,
    });
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Capshug doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
      );
    expect(analytics.read()).not.toContainEqual({ event: "purchases_restored", properties: {} });
    purchases.nextRestore("failed");
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Capshug couldn't restore your purchases. Try again.");
    purchases.storeHoldsPurchase();
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(analytics.read()).toContainEqual({ event: "purchases_restored", properties: {} });
  });

  test("as the first screen, has no header bar over the plans and opens Settings from its own row, so people can sign out instead of subscribing", async () => {
    await show(<SubscribeRoute />, { subscribed: false });
    expect(headerBar()).toBe(false);
    await page.getByRole("button", { name: "Settings" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("someone who already has a plan and lands on the paywall by a link is taken to Today", async () => {
    await show(<SubscribeRoute />, { subscribed: true });
    await expect.poll(() => routerReplacements()).toEqual(["/"]);
  });

  test("with Account open over the paywall, becoming subscribed leaves Account open", async () => {
    setRouterHistory({ canGoBack: true, focused: false });
    const { client } = await show(<SubscribeRoute />, { subscribed: false });
    await page.getByRole("button", { name: "$3.99 a month" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    await expect.element(page.getByRole("button", { name: "Restore purchases" })).toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });
});
