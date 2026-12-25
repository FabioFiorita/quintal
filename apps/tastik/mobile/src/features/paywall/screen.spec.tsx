import {
  routerNavigations,
  routerPosition,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { paywallRoute } from "../../ui/index.ts";
import { PaywallScreen, SubscribeScreen } from "./screen.tsx";

const headerBar = () => paywallRoute(routerPosition(), {}).headerShown !== false;

describe("the paywall on the phone", () => {
  const { show } = useTestScreen();

  test("buying the yearly plan subscribes the account and records the funnel", async () => {
    const { client, analytics, purchases } = await show(<PaywallScreen />, { subscribed: false });
    await page.getByRole("button", { name: "$14.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(purchases.read()).toEqual([{ user: "local-1", period: "yearly" }]);
    await expect
      .poll(() => analytics.read().filter(({ event }) => event !== "screen_viewed"))
      .toEqual([
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      ]);
  });

  test("restoring with nothing in the store says there's no subscription yet, and restoring a purchase the store holds subscribes the account", async () => {
    const { client, analytics, purchases } = await show(<PaywallScreen />, { subscribed: false });
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Tastik doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
      );
    expect(analytics.read()).not.toContainEqual({ event: "purchases_restored", properties: {} });
    purchases.nextRestore("failed");
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tastik couldn't restore your purchases. Try again.");
    purchases.storeHoldsPurchase();
    await page.getByRole("button", { name: "Restore purchases" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(analytics.read()).toContainEqual({ event: "purchases_restored", properties: {} });
  });

  test("as the first screen, has no header bar over the plans and opens Settings from its own row, so people can sign out instead of subscribing", async () => {
    await show(<SubscribeScreen />, { subscribed: false });
    expect(headerBar()).toBe(false);
    await page.getByRole("button", { name: "Settings" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("buying on the paywall in front opens Your lists", async () => {
    setRouterHistory({ canGoBack: false, focused: true });
    const { client } = await show(<SubscribeScreen />, { subscribed: false });
    await page.getByRole("button", { name: "$14.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    await expect.poll(() => routerNavigations()).toEqual(["/"]);
  });

  test("bought from the paywall over Account, both close and Your lists shows", async () => {
    setRouterHistory({ canGoBack: true, focused: true, below: "account" });
    const { client } = await show(<SubscribeScreen />, { subscribed: false });
    await page.getByRole("button", { name: "$14.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    await expect.poll(() => routerNavigations()).toEqual(["dismiss 2"]);
    expect(routerReplacements()).toEqual([]);
  });
});

describe("the list Tastik's paywall names", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("when the lists didn't load and the retry is slow, still shows the plans and says your lists", async () => {
    await show(<PaywallScreen />, {
      subscribed: false,
      lists: [],
      before: async (client) => {
        vi.spyOn(client, "listLists")
          .mockRejectedValueOnce(new Error("Network request failed"))
          .mockReturnValue(new Promise(() => {}));
      },
    });
    await expect.element(page.getByText("Your lists", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "$2.99 a month" })).toBeVisible();
  });
});
