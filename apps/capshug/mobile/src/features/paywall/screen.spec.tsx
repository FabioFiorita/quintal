import {
  routerNavigations,
  routerPosition,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import SubscribeRoute from "../../app/subscribe.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { paywallRoute } from "../../ui/index.ts";

function medicine(client: LocalCapshugClient, name: string): CreateMedicine {
  return {
    id: client.newId(),
    name,
    form: "pill",
    stock: 30,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-12-04",
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  };
}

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

  test("SUB-3: the monthly plan has no trial", async () => {
    const { client, analytics } = await show(<SubscribeRoute />, { subscribed: false });
    await page.getByRole("button", { name: "$3.99 a month" }).click();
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

  test("SUB-7: Check again finds a subscription bought on another device", async () => {
    const { client, analytics, purchases } = await show(<SubscribeRoute />, {
      subscribed: false,
    });
    purchases.nextPurchase("failed");
    await page.getByRole("button", { name: "$3.99 a month" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("The purchase didn't go through. Try again.");
    const checkAgain = page.getByRole("button", { name: "I already subscribed" });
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

  test("as the first screen, has no header bar over the plans and opens Settings from its own row, so people can sign out instead of subscribing", async () => {
    await show(<SubscribeRoute />, { subscribed: false });
    expect(headerBar()).toBe(false);
    await page.getByRole("button", { name: "Settings" }).click();
    expect(routerNavigations()).toEqual(["/account"]);
  });

  test("reached by signing in, shows Settings in its row once Sign in under it is gone", async () => {
    setRouterHistory({ canGoBack: true, below: "sign-in" });
    await show(<SubscribeRoute />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    expect(headerBar()).toBe(true);
    expect(page.getByRole("button", { name: "Settings" }).elements()).toEqual([]);
    setRouterHistory({ canGoBack: false });
    await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
    expect(headerBar()).toBe(false);
  });

  test("as the first screen, keeps its one Settings while Settings is open over it", async () => {
    setRouterHistory({ above: "account" });
    await show(<SubscribeRoute />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
    expect(headerBar()).toBe(false);
  });

  test("opened as a sheet over the app, leaves the top-left corner to the sheet's close button", async () => {
    setRouterHistory({ canGoBack: true });
    await show(<SubscribeRoute />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    expect(headerBar()).toBe(true);
    await expect.element(page.getByRole("button", { name: "Settings" })).not.toBeInTheDocument();
  });

  test("bought from the paywall over Account, both sheets close and Today shows", async () => {
    setRouterHistory({ canGoBack: true, focused: true, below: "account" });
    const { client } = await show(<SubscribeRoute />, { subscribed: false });
    await page.getByRole("button", { name: "$3.99 a month" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    await expect.poll(() => routerNavigations()).toEqual(["dismiss 2"]);
    expect(routerReplacements()).toEqual([]);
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

  test("speaks Portuguese, in reais", async () => {
    await show(<SubscribeRoute />, { subscribed: false, locale: "pt-BR" });
    await expect
      .element(page.getByRole("button", { name: "R$ 79,99 por ano, primeira semana grátis" }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "R$ 19,90 por mês" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Já assinei" })).toBeVisible();
  });
});

describe("the medicine Capshug's paywall names", () => {
  const { show } = useTestScreen();

  test("names the medicine added in the first run", async () => {
    await show(<SubscribeRoute />, {
      subscribed: false,
      firstMedicineKept: {
        id: "00000000-0000-4000-8000-000000000101",
        name: "Sinvastatina 20 mg",
        form: "pill",
        stock: 30,
        schedules: [
          {
            id: "00000000-0000-4000-8000-000000000102",
            kind: "times",
            startsOn: "2026-12-04",
            times: [{ time: "08:00", amount: 1 }],
            every: 1,
            unit: "day",
          },
        ],
      },
    });
    await expect.element(page.getByText("Sinvastatina 20 mg")).toBeVisible();
  });

  test("after the subscription ends, names their first active medicine and skips paused ones", async () => {
    await show(<SubscribeRoute />, {
      before: async (client) => {
        const paused = await client.createMedicine(medicine(client, "Amoxicilina 500 mg"));
        await client.pauseMedicine(paused.id, { until: null });
        await client.createMedicine(medicine(client, "Sinvastatina 20 mg"));
        client.lapse();
      },
    });
    await expect.element(page.getByText("Sinvastatina 20 mg")).toBeVisible();
    await expect.element(page.getByText("Amoxicilina 500 mg")).not.toBeInTheDocument();
  });

  test("with no active medicine, says your medicines", async () => {
    await show(<SubscribeRoute />, {
      before: async (client) => {
        const paused = await client.createMedicine(medicine(client, "Amoxicilina 500 mg"));
        await client.pauseMedicine(paused.id, { until: null });
        client.lapse();
      },
    });
    await expect.element(page.getByText("Your medicines")).toBeVisible();
  });

  test("with no medicine yet, says seus remédios in Portuguese", async () => {
    await show(<SubscribeRoute />, { subscribed: false, locale: "pt-BR" });
    await expect.element(page.getByText("Seus remédios")).toBeVisible();
  });
});
