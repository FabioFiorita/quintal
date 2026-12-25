import {
  routerNavigations,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { localSession, type LocalSessionOptions } from "../client/local.ts";
import { productClient, type ProductClient } from "../client/product.ts";
import { openPaywallOnRefusal, subscriptionScreens } from "./index.ts";
import { createLocalPurchases } from "./purchases/local.tsx";
import { exampleWording } from "./testing/wording.ts";

const { render } = useScreenRoot(exampleWording);

const example = productClient<ProductClient, { error: string }>()({
  name: "Example",
  appPath: "",
  offlineQueries: {},
});

function open(
  screen: "SubscribeScreen" | "SubscriptionSection",
  { needsNoPaywall = false, ...options }: LocalSessionOptions & { needsNoPaywall?: boolean } = {},
) {
  const { methods, controls } = localSession(example, {
    signedIn: true,
    subscribed: false,
    ...options,
  });
  const client = { ...methods, newId: () => crypto.randomUUID() };
  const { purchases } = createLocalPurchases({
    prices: { yearly: "$9", monthly: "$1" },
    onBought: controls.subscribe,
  });
  const ignored = () => {};
  const Screen = subscriptionScreens({
    product: example,
    useNeedsNoPaywall: () => needsNoPaywall,
    usePaywall: () => ({
      purchases,
      variables: {},
      analytics: {
        purchaseStarted: ignored,
        purchaseCompleted: ignored,
        purchasesRestored: ignored,
        subscriptionChecked: ignored,
      },
    }),
    usePlanWords: () => ({
      subscribe: "Subscribe",
      none: "You don't have a subscription.",
      writeDate: (instant) => instant.slice(0, 10),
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
  return { client, controls, queryClient };
}

const buy = () => page.getByRole("button", { name: "$9 a year, first week free" }).click();

test("the paywall as the first screen opens Settings from its own row, so people can sign out instead of subscribing", async () => {
  open("SubscribeScreen");
  await page.getByRole("button", { name: "Settings" }).click();
  expect(routerNavigations()).toEqual(["/account"]);
});

test("buying on the paywall in front opens the app", async () => {
  open("SubscribeScreen");
  await buy();
  await expect.poll(routerReplacements).toEqual(["/"]);
});

test("buying on the paywall over Settings closes both", async () => {
  setRouterHistory({ canGoBack: true, below: "account" });
  open("SubscribeScreen");
  await buy();
  await expect.poll(routerNavigations).toEqual(["dismiss 2"]);
});

test("with Settings open over the paywall, becoming subscribed leaves Settings open", async () => {
  setRouterHistory({ canGoBack: true, focused: false });
  const { client } = open("SubscribeScreen");
  await buy();
  await expect.poll(async () => (await client.subscription()).active).toBe(true);
  await expect.element(page.getByRole("button", { name: "I already subscribed" })).toBeEnabled();
  expect(routerNavigations()).toEqual([]);
});

test("the paywall as the first screen closes once the app needs none", async () => {
  open("SubscribeScreen", { needsNoPaywall: true });
  await expect.poll(routerReplacements).toEqual(["/"]);
});

test("Settings offers the plans to someone without a subscription", async () => {
  open("SubscriptionSection");
  const row = page.getByRole("button", { name: "Subscribe", exact: true });
  await expect.element(row.getByText("You don't have a subscription.")).toBeVisible();
  await row.click();
  expect(routerNavigations()).toEqual(["/subscribe"]);
});

const refused = new example.ApiError(402, { error: "subscription_required" });

test.each([
  { when: "the plan has ended", opens: true },
  { when: "the plan was renewed on another device", subscribed: true, opens: false },
  { when: "the subscription can't be checked", offline: true, opens: true },
  { when: "the app already opens on the paywall", opensOnPaywall: true, opens: false },
  { when: "the refusal is about something else", error: new Error("Example"), opens: false },
])(
  "a refused change when $when: the paywall opens is $opens",
  async ({ subscribed = false, offline, opensOnPaywall = false, error = refused, opens }) => {
    const { client, controls, queryClient } = open("SubscriptionSection", { subscribed });
    if (offline) controls.failNext("subscription", new Error("Network request failed"));
    await openPaywallOnRefusal({
      error,
      queryClient,
      refresh: example.refreshSubscriptionMutationOptions(client),
      opensOnPaywall: () => opensOnPaywall,
    });
    expect(routerNavigations()).toEqual(opens ? ["/subscribe"] : []);
  },
);
