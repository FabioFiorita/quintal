import { TastikApiError } from "@tastik/client";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const checkFailed = () => new TastikApiError(503, { error: "subscription_check_failed" });

describe("the paywall", () => {
  const { state, open } = useTestApp(1280);
  const heading = () => page.getByRole("heading", { level: 1 });
  const plan = (price: string) =>
    page
      .getByRole("listitem")
      .filter({ hasText: price })
      .getByRole("button", { name: "Subscribe" });
  const yearly = () => plan("a year");

  test("a new account sees the paywall in the page, and opens the lists after buying", async () => {
    const client = await open("/", { subscribed: false });
    await expect.element(heading()).toHaveTextContent("Subscribe to keep your lists");
    await expect.element(page.getByText("$14.99 a year, first week free")).toBeVisible();
    await expect.element(page.getByText("$2.99 a month")).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Tastik, your lists" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: /^Your account/ })).toBeVisible();
    await yearly().click();
    await expect.element(heading()).toHaveTextContent("Your lists");
    await expect.element(page.getByText("No lists yet")).toBeVisible();
    const user = (await client.session())?.account.id;
    expect(state.purchases.read()).toEqual([{ user, planId: "$rc_annual" }]);
    expect(state.analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "paywall", locale: "en" } },
      { event: "purchase_started", properties: { period: "yearly" } },
      { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
    ]);
  });

  test("when the subscription can't be checked, the lists open instead of the paywall", async () => {
    await open("/", { before: (client) => client.failNext("subscription", checkFailed()) });
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("without a subscription, lists read but a change opens the paywall", async () => {
    await open("/", {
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

  test("says when a purchase doesn't go through, and buys on the next try", async () => {
    await open("/", { subscribed: false });
    state.purchases.failNextPurchase();
    await yearly().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("The purchase didn't go through. Try again.");
    expect(state.purchases.read()).toEqual([]);
    expect(state.analytics.read()).toContainEqual({ event: "purchase_failed", properties: {} });
    expect(state.analytics.read()).not.toContainEqual(
      expect.objectContaining({ event: "purchase_completed" }),
    );
    await page.getByRole("button", { name: "I already subscribed" }).click();
    await expect.element(page.getByRole("alert")).toMatchTextContent(/doesn't see a subscription/);
    await yearly().click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("says when the paywall doesn't load, and loads it again", async () => {
    await open("/", { subscribed: false });
    state.purchases.failNextPaywall();
    await expect.element(page.getByText("The plans didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await yearly().click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("checks again for a subscription bought elsewhere", async () => {
    const client = await open("/", { subscribed: false });
    const checkAgain = page.getByRole("button", { name: "I already subscribed" });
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
    await client.subscribe();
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
    const checkout = "https://preview.tastik.fabiofiorita.com/app/subscribe";
    const client = await open("/", { subscribed: false, checkout });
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
    await client.subscribe();
    await page.getByRole("button", { name: "I already subscribed" }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });
});
