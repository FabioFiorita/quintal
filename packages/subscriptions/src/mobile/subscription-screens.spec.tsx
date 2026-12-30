import {
  routerNavigations,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { productClient, type ProductClient } from "../client/product.ts";
import { testSession } from "../client/testing-session.ts";
import { openPaywallOnRefusal, subscriptionScreens } from "./index.ts";
import { createLocalPurchases } from "./purchases/local.tsx";
import { exampleWording } from "./testing/wording.ts";

const { render } = useScreenRoot(exampleWording);

const example = productClient<ProductClient, { error: string }>()({
  name: "Example",
  appPath: "",
  offlineQueries: {},
});

async function open(
  screen: "SubscribeScreen" | "SubscriptionSection",
  { needsNoPaywall = false, active = false } = {},
) {
  const { client, subscribe } = await testSession({
    host: location.origin,
    product: example.accountProduct,
    active,
  });
  const { purchases } = createLocalPurchases({
    prices: { yearly: "$9", monthly: "$1" },
    onBought: subscribe,
  });
  const Screen = subscriptionScreens({
    product: example,
    useNeedsNoPaywall: () => needsNoPaywall,
    ProScene: () => null,
    usePaywall: () => ({
      purchases,
      variables: {},
      analytics: { record: () => {} },
    }),
    usePlanWords: () => ({
      subscribe: "Subscribe",
      none: "You don't have a subscription.",
    }),
  })[screen];
  const queryClient = example.offline([]).createQueryClient(client);
  render(
    <example.ClientProvider client={client}>
      <QueryClientProvider client={queryClient}>
        <Screen />
      </QueryClientProvider>
    </example.ClientProvider>,
  );
  return { client, queryClient };
}

const buy = () => page.getByRole("button", { name: "$9 a year, first week free" }).click();

test("the paywall as the first screen opens Settings from its own row, so people can sign out instead of subscribing", async () => {
  await open("SubscribeScreen");
  await page.getByRole("button", { name: "Settings" }).click();
  expect(routerNavigations()).toEqual(["/account"]);
});

test("buying on the paywall in front opens the app", async () => {
  await open("SubscribeScreen");
  await buy();
  await expect.poll(routerReplacements).toEqual(["/"]);
});

test("buying on the paywall over Settings closes both", async () => {
  setRouterHistory({ canGoBack: true, below: "account" });
  await open("SubscribeScreen");
  await buy();
  await expect.poll(routerNavigations).toEqual(["dismiss 2"]);
});

test("with Settings open over the paywall, becoming subscribed leaves Settings open", async () => {
  setRouterHistory({ canGoBack: true, focused: false });
  const { client } = await open("SubscribeScreen");
  await buy();
  await expect.poll(async () => (await client.subscription()).active).toBe(true);
  await expect.element(page.getByRole("button", { name: "Restore purchases" })).toBeVisible();
  expect(routerNavigations()).toEqual([]);
});

test("the paywall as the first screen closes once the app needs none", async () => {
  await open("SubscribeScreen", { needsNoPaywall: true });
  await expect.poll(routerReplacements).toEqual(["/"]);
});

test("Settings offers the plans to someone without a subscription", async () => {
  await open("SubscriptionSection");
  const row = page.getByRole("button", { name: "Subscribe", exact: true });
  await expect.element(row.getByText("You don't have a subscription.")).toBeVisible();
  await row.click();
  expect(routerNavigations()).toEqual(["/subscribe"]);
});

const refused = new example.ApiError(402, { error: "subscription_required" });

test.each([
  { when: "the plan has ended", opens: true },
  { when: "the plan was renewed on another device", active: true, opens: false },
  { when: "the subscription can't be checked", offline: true, opens: true },
  { when: "the app already opens on the paywall", opensOnPaywall: true, opens: false },
  { when: "the refusal is about something else", error: new Error("Example"), opens: false },
])(
  "a refused change when $when: the paywall opens is $opens",
  async ({ active = false, offline, opensOnPaywall = false, error = refused, opens }) => {
    const { client, queryClient } = await open("SubscriptionSection", { active });
    if (offline) {
      vi.mocked(client.subscription).mockRejectedValueOnce(new Error("Network request failed"));
    }
    await openPaywallOnRefusal({
      error,
      queryClient,
      refresh: example.refreshSubscriptionMutationOptions(client),
      opensOnPaywall: () => opensOnPaywall,
    });
    expect(routerNavigations()).toEqual(opens ? ["/subscribe"] : []);
  },
);
