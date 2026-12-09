import {
  routerNavigations,
  routerPosition,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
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

  test("buying the monthly plan subscribes the account, with no trial", async () => {
    const { client, analytics, purchases } = await show(<PaywallScreen />, { subscribed: false });
    await page.getByRole("button", { name: "$2.99 a month" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    expect(purchases.read()).toEqual([{ user: "local-1", period: "monthly" }]);
    await expect
      .poll(() => analytics.read().filter(({ event }) => event !== "screen_viewed"))
      .toEqual([
        { event: "purchase_started", properties: { period: "monthly" } },
        { event: "purchase_completed", properties: { period: "monthly", free_trial: false } },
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

  test("says when a purchase fails, and Check again says when nothing is there yet", async () => {
    const { purchases, analytics } = await show(<PaywallScreen />, { subscribed: false });
    purchases.nextPurchase("failed");
    await page.getByRole("button", { name: "$2.99 a month" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("The purchase didn't go through. Try again.");
    await page.getByRole("button", { name: "I already subscribed" }).click();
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

  test("as the first screen, has no header bar over the plans and opens Settings from its own row, so people can sign out instead of subscribing", async () => {
    await show(<SubscribeScreen />, { subscribed: false });
    expect(headerBar()).toBe(false);
    await page.getByRole("button", { name: "Settings" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("reached by signing in, shows Settings in its row once Sign in under it is gone", async () => {
    setRouterHistory({ canGoBack: true, below: "sign-in" });
    await show(<SubscribeScreen />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$2.99 a month" })).toBeVisible();
    expect(headerBar()).toBe(true);
    expect(page.getByRole("button", { name: "Settings" }).elements()).toEqual([]);
    setRouterHistory({ canGoBack: false });
    await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
    expect(headerBar()).toBe(false);
  });

  test("as the first screen, keeps its one Settings while Settings is open over it", async () => {
    setRouterHistory({ above: "account" });
    await show(<SubscribeScreen />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
    expect(headerBar()).toBe(false);
  });

  test("opened over the app, leaves the top-left corner to the back button", async () => {
    setRouterHistory({ canGoBack: true });
    await show(<SubscribeScreen />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$2.99 a month" })).toBeVisible();
    expect(headerBar()).toBe(true);
    expect(page.getByRole("button", { name: "Settings" }).elements()).toEqual([]);
  });

  test("speaks Portuguese, in reais", async () => {
    await show(<PaywallScreen />, { subscribed: false, locale: "pt-BR" });
    await expect
      .element(page.getByRole("button", { name: "R$ 59,90 por ano, primeira semana grátis" }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "R$ 14,90 por mês" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Já assinei" })).toBeVisible();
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

  test("with Account open over the paywall, becoming subscribed leaves Account open", async () => {
    setRouterHistory({ canGoBack: true, focused: false });
    const { client } = await show(<SubscribeScreen />, { subscribed: false });
    await page.getByRole("button", { name: "$14.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    await expect.element(page.getByRole("button", { name: "Restore purchases" })).toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });
});

describe("the list Tastik's paywall names", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("names the list made in the first run", async () => {
    await show(<PaywallScreen />, {
      subscribed: false,
      lists: [],
      starterListLeft: {
        id: "00000000-0000-4000-8000-000000000201",
        name: "Weekly shop",
        kind: "stepper",
        icon: "cart",
        color: "green",
        items: [{ name: "Oat milk", count: 2 }],
      },
    });
    await expect.element(page.getByText("Weekly shop", { exact: true })).toBeVisible();
  });

  test("after the subscription ends, names their first list", async () => {
    await show(<PaywallScreen />, {
      lists: [],
      before: async (client) => {
        await client.createList({ id: crypto.randomUUID(), name: "Weekend", kind: "simple" });
        client.lapse();
      },
    });
    await expect.element(page.getByText("Weekend", { exact: true })).toBeVisible();
  });

  test("names their own list, not a newer one shared with them", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({
      world,
      account: "ana@example.com",
      name: "Ana",
      now: () => "2100-01-01T00:00:00.000Z",
    });
    const groceries = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await show(<PaywallScreen />, {
      world,
      lists: [],
      before: async (client) => {
        await client.createList({ id: crypto.randomUUID(), name: "Weekend", kind: "simple" });
        await ana.invite(groceries.id, { email: "you@example.com" });
        const [invitation] = await client.receivedInvitations();
        await client.acceptInvitation(invitation!.id);
        client.lapse();
      },
    });
    await expect.element(page.getByText("Weekend", { exact: true })).toBeVisible();
    expect(page.getByText("Groceries", { exact: true }).elements()).toEqual([]);
  });

  test("with no list yet, says your lists", async () => {
    await show(<PaywallScreen />, { subscribed: false, lists: [] });
    await expect.element(page.getByText("Your lists", { exact: true })).toBeVisible();
  });

  test("with no list yet, says suas listas in Portuguese", async () => {
    await show(<PaywallScreen />, { subscribed: false, lists: [], locale: "pt-BR" });
    await expect.element(page.getByText("Suas listas", { exact: true })).toBeVisible();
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
