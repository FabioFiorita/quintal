import { TastikApiError } from "@tastik/client";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const checkFailed = () => new TastikApiError(503, { error: "subscription_check_failed" });

describe.each([1280, 320])("the paywall at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const plan = (price: string) =>
    page
      .getByRole("listitem")
      .filter({ hasText: price })
      .getByRole("button", { name: "Subscribe" });
  const yearly = () => plan("a year");
  const sidebar = width >= 768;
  const newList = async (name: string) => {
    await page.getByRole("button", { name: "New list" }).first().click();
    await page.getByRole("button", { name: "Name it" }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
    await page.getByRole("button", { name: "Create", exact: true }).click();
  };

  test("a new account sees the paywall in the page, and opens the lists after buying", async () => {
    open("/", { subscribed: false });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    await expect.element(page.getByText("$14.99 a year, first week free")).toBeVisible();
    await expect.element(page.getByText("$2.99 a month")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
    await expect.element(page.getByRole("link", { name: "Tastik, your lists" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: /^Your account/ })).toBeVisible();
    await yearly().click();
    await expect.element(heading()).toHaveTextContent("Your lists");
    await expect.element(page.getByText("No lists yet. Make your first one.")).toBeVisible();
    expect(state.purchases.read()).toEqual([{ user: "local-1", planId: "$rc_annual" }]);
    expect(state.analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "paywall", locale: "en" } },
      { event: "purchase_started", properties: { period: "yearly" } },
      { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
    ]);
  });

  test("buying the monthly plan opens the lists, with no trial", async () => {
    open("/", { subscribed: false });
    await plan("a month").click();
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(state.purchases.read()).toEqual([{ user: "local-1", planId: "$rc_monthly" }]);
    expect(state.analytics.read()).toContainEqual({
      event: "purchase_completed",
      properties: { period: "monthly", free_trial: false },
    });
  });

  test("without a subscription, lists read but a change opens the paywall", async () => {
    open("/", {
      subscribed: false,
      lists: [{ name: "Packing", kind: "simple", items: [{ name: "Socks" }] }],
    });
    await expect
      .element(page.getByText("Your own lists are read-only until you subscribe."))
      .toBeVisible();
    await page.getByRole("link", { name: /Packing/ }).click();
    await expect.element(heading()).toHaveTextContent("Packing");
    await expect.element(page.getByText("Socks")).toBeVisible();
    await page.getByRole("textbox", { name: "New item" }).fill("Hat");
    await userEvent.keyboard("{Enter}");
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    await expect
      .element(page.getByText("Your own lists are read-only until you subscribe."))
      .not.toBeInTheDocument();
    await yearly().click();
    await expect.element(heading()).toHaveTextContent("Packing");
    await page.getByRole("textbox", { name: "New item" }).fill("Hat");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Hat")).toBeVisible();
    await expect
      .element(page.getByText("Your own lists are read-only until you subscribe."))
      .not.toBeInTheDocument();
  });

  test("the read-only note leads to the paywall and back", async () => {
    open("/", { subscribed: false, lists: [{ name: "Packing", kind: "simple" }] });
    await page.getByRole("link", { name: "Subscribe" }).click();
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    await plan("a month").click();
    await expect.element(heading()).toHaveTextContent(sidebar ? "Packing" : "Your lists");
  });

  test("returns to the address that asked for a subscription", async () => {
    const client = open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    client.failNext("getList", new TastikApiError(402, { error: "subscription_required" }));
    if (!sidebar) await page.getByRole("link", { name: /Packing/ }).click();
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    const listPath = state.router.router.state.location.search.next;
    expect(listPath).toMatch(/^\/lists\//);
    await plan("a month").click();
    await expect.element(heading()).toHaveTextContent("Packing");
    expect(state.router.router.state.location.pathname).toBe(listPath);
  });

  test("opens when a change answers that a subscription is needed", async () => {
    const client = open("/");
    await expect.element(heading()).toHaveTextContent("Your lists");
    client.failNext("createList", new TastikApiError(402, { error: "subscription_required" }));
    await newList("Kitchen");
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
  });

  test("says when a purchase doesn't go through, and buys on the next try", async () => {
    open("/", { subscribed: false });
    state.purchases.failNextPurchase();
    await yearly().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("The purchase didn't go through. Try again.");
    expect(state.purchases.read()).toEqual([]);
    expect(state.analytics.read()).not.toContainEqual(
      expect.objectContaining({ event: "purchase_completed" }),
    );
    await yearly().click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("shows the plans loading until the paywall draws", async () => {
    open("/", { subscribed: false });
    const draw = state.purchases.holdNextPaywall();
    await expect.element(page.getByRole("status")).toHaveTextContent("Loading the plans…");
    await expect.element(yearly()).not.toBeInTheDocument();
    draw();
    await expect.element(yearly()).toBeVisible();
    await expect.element(page.getByText("Loading the plans…")).not.toBeInTheDocument();
  });

  test("says when the paywall doesn't load, and loads it again", async () => {
    open("/", { subscribed: false });
    state.purchases.failNextPaywall();
    await expect.element(page.getByText("The plans didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await yearly().click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("names the list made in the first run", async () => {
    open("/subscribe", {
      subscribed: false,
      starterListLeft: {
        id: "00000000-0000-4000-8000-0000000000c1",
        name: "Weekly shop",
        kind: "simple",
        icon: "cart",
        color: "green",
        items: [{ name: "Milk" }],
      },
    });
    await expect.element(page.getByText("Weekly shop", { exact: true })).toBeVisible();
  });

  test("names the first of their own lists, newest first, or their lists when they have none", async () => {
    open("/subscribe", {
      subscribed: false,
      lists: [
        { name: "Packing", kind: "simple" },
        { name: "Weekend", kind: "simple" },
      ],
    });
    await expect.element(page.getByText("Packing", { exact: true })).toBeVisible();
    open("/subscribe", { subscribed: false });
    await expect.element(page.getByText("Your lists", { exact: true })).toBeVisible();
  });

  test("checks again for a subscription bought elsewhere", async () => {
    const client = open("/", { subscribed: false });
    const checkAgain = page.getByRole("button", { name: "Already subscribed? Check again" });
    await checkAgain.click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Tastik doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
      );
    client.failNext("subscription", checkFailed());
    await checkAgain.click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tastik couldn't check your subscription just now. Try again.");
    client.subscribe();
    await checkAgain.click();
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(
      state.analytics.read().filter((entry) => entry.event === "subscription_checked"),
    ).toEqual([
      { event: "subscription_checked", properties: { active: false } },
      { event: "subscription_checked", properties: { active: true } },
    ]);
  });

  test("on the desktop, subscribes in the browser and opens the lists after checking again", async () => {
    const checkout = "https://dev.tastik.fabiofiorita.com/app/subscribe";
    const client = open("/", { subscribed: false, checkout });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    await expect.element(page.getByText("a year")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Subscribe", exact: true }).click();
    await expect
      .element(page.getByRole("status"))
      .toHaveTextContent("Finish subscribing in your browser, then come back and check again.");
    expect(state.opened).toEqual([checkout]);
    expect(state.purchases.read()).toEqual([]);
    expect(state.analytics.read()).not.toContainEqual(
      expect.objectContaining({ event: "purchase_completed" }),
    );
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    client.subscribe();
    await page.getByRole("button", { name: "Already subscribed? Check again" }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("says when the subscription can't be checked, without asking to pay", async () => {
    const client = open("/");
    await expect.element(heading()).toHaveTextContent("Your lists");
    client.failNext("createList", checkFailed());
    await newList("Kitchen");
    await expect
      .element(page.getByText("Tastik couldn't check your subscription just now. Try again."))
      .toBeVisible();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("speaks Portuguese, in reais", async () => {
    open("/", { subscribed: false, locale: "pt-BR" });
    await expect.element(heading()).toHaveTextContent("Assine para guardar suas listas");
    await expect.element(page.getByText("R$ 59,90 por ano, primeira semana grátis")).toBeVisible();
    await expect.element(page.getByText("R$ 14,90 por mês")).toBeVisible();
    await page
      .getByRole("listitem")
      .filter({ hasText: "por ano" })
      .getByRole("button", { name: "Assinar" })
      .click();
    await expect.element(heading()).toHaveTextContent("Suas listas");
  });
});
