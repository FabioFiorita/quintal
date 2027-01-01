import { sessionQueryOptions } from "@quintal/auth/client";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { Pressable, Text } from "react-native";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Subscription } from "../contracts/schemas.ts";
import type { PaywallProps, PaywallVariables, PlanChoice } from "./index.ts";
import { StorePaywall } from "./store-paywall.tsx";
import { exampleWording } from "./testing/wording.ts";

const notYet =
  "Example doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.";

const restoreFailed = "Example couldn't restore your purchases. Try again.";
const active: Subscription = { active: true, expiresAt: null };
const inactive: Subscription = { active: false, expiresAt: null };
const retry = () => page.getByRole("button", { name: "Try again" });

const yearly: PlanChoice = { period: "yearly", freeTrial: true };
const monthly: PlanChoice = { period: "monthly", freeTrial: false };

function StandInPaywall(events: PaywallProps) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Buy yearly"
        onPress={() => {
          events.onPurchaseStarted(yearly);
          events.onPurchaseCompleted(yearly);
        }}
      >
        <Text>Buy yearly</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fail"
        onPress={() => {
          events.onPurchaseStarted(monthly);
          events.onPurchaseFailed();
        }}
      >
        <Text>Fail</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open the store's sheet"
        onPress={() => events.onPurchaseStarted(yearly)}
      >
        <Text>Open the store's sheet</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close the store's sheet"
        onPress={events.onPurchaseCancelled}
      >
        <Text>Close the store's sheet</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Start a restore"
        onPress={events.onRestoreStarted}
      >
        <Text>Start a restore</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Restore"
        onPress={events.onRestoreCompleted}
      >
        <Text>Restore</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Restore finds nothing"
        onPress={events.onNothingRestored}
      >
        <Text>Restore finds nothing</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Restore fails"
        onPress={events.onRestoreFailed}
      >
        <Text>Restore fails</Text>
      </Pressable>
    </>
  );
}

const { render } = useScreenRoot(exampleWording);

const sessionFor = (id: string) => ({
  account: {
    id,
    email: "qa@example.com",
    name: "QA",
    emailVerified: true,
    twoFactorEnabled: false,
  },
});

function open({
  account = "account-one" as string | null,
  variables = {} as PaywallVariables | undefined,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  logIn = async () => {},
  answers = [] as Subscription[],
  answered = Promise.resolve(),
} = {}) {
  const recorded: unknown[] = [];
  let checks = 0;
  function Screen() {
    const check = useMutation({
      mutationFn: async () => {
        checks += 1;
        await answered;
        return answers.shift() ?? inactive;
      },
    });
    return (
      <StorePaywall
        prefix="example"
        session={account ? sessionFor(account) : null}
        purchases={{ logIn, restore: async () => false, Paywall: StandInPaywall }}
        variables={variables}
        check={check}
        analytics={{ record: (event, properties) => recorded.push([event, properties]) }}
        onPurchased={() => recorded.push(["purchased"])}
        onSubscribed={() => recorded.push(["subscribed"])}
      />
    );
  }
  render(
    <QueryClientProvider client={client}>
      <Screen />
    </QueryClientProvider>,
  );
  return { recorded, checks: () => checks };
}

test("a purchase records the plan and asks the server again", async () => {
  const screen = open({ answers: [active] });
  await page.getByRole("button", { name: "Buy yearly" }).click();
  await expect.poll(screen.checks).toBe(1);
  expect(screen.recorded).toEqual([
    ["purchase_started", { period: "yearly" }],
    ["purchase_completed", { period: "yearly", free_trial: true }],
    ["purchased"],
    ["subscribed"],
  ]);
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

test("until something goes wrong, the store's paywall has the screen to itself", async () => {
  open();
  await expect.element(page.getByRole("button", { name: "Buy yearly" })).toBeVisible();
  await expect.element(retry()).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "I already subscribed" }))
    .not.toBeInTheDocument();
});

test("a purchase the server can't see yet says so, and Try again finds it once it can", async () => {
  const screen = open({ answers: [inactive, active] });
  await page.getByRole("button", { name: "Buy yearly" }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent(notYet);
  expect(screen.recorded).not.toContainEqual(["subscribed"]);
  await retry().click();
  await expect.poll(() => screen.recorded).toContainEqual(["subscribed"]);
  expect(screen.recorded).toContainEqual(["subscription_checked", { active: true }]);
  await expect.element(retry()).not.toBeInTheDocument();
});

test("while the server answers, a loading state covers the plans and Try again", async () => {
  const answered = Promise.withResolvers<void>();
  const screen = open({ answered: answered.promise });
  const plans = page.getByRole("button", { name: "Buy yearly" });
  await plans.click();
  await expect.element(page.getByLabelText("Example")).toBeInTheDocument();
  await expect.element(plans).not.toBeInTheDocument();
  await expect.element(retry()).not.toBeInTheDocument();
  answered.resolve();
  await expect.element(page.getByRole("alert")).toHaveTextContent(notYet);
  await expect.element(page.getByLabelText("Example")).not.toBeInTheDocument();
  await expect.element(plans).toBeVisible();
  expect(screen.checks()).toBe(1);
});

test.each(["Restore finds nothing", "Restore fails"])(
  "%s, but the server knows the subscription: it opens the app",
  async (outcome) => {
    const screen = open({ answers: [active] });
    await page.getByRole("button", { name: outcome }).click();
    await expect.poll(() => screen.recorded).toContainEqual(["subscribed"]);
    expect(screen.recorded).toEqual([["subscription_checked", { active: true }], ["subscribed"]]);
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test.each([
  { outcome: "Restore finds nothing", server: "sees no subscription", says: notYet },
  { outcome: "Restore fails", server: "sees no subscription", says: restoreFailed },
  { outcome: "Restore fails", server: "doesn't answer", says: restoreFailed },
])(
  "$outcome and the server $server: says so, with Try again",
  async ({ outcome, server, says }) => {
    const answered =
      server === "doesn't answer" ? Promise.reject(new Error("offline")) : Promise.resolve();
    answered.catch(() => {});
    const screen = open({ answered });
    await page.getByRole("button", { name: outcome }).click();
    await expect.element(page.getByRole("alert")).toHaveTextContent(says);
    await expect.element(retry()).toBeEnabled();
    expect(screen.checks()).toBe(1);
    expect(screen.recorded).not.toContainEqual(["purchases_restored", {}]);
    expect(screen.recorded).not.toContainEqual(["subscribed"]);
  },
);

test("a failed purchase says so without asking the server, and a restore asks it", async () => {
  const screen = open();
  await page.getByRole("button", { name: "Fail" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("The purchase didn't go through. Try again.");
  await expect.element(retry()).toBeEnabled();
  expect(screen.checks()).toBe(0);
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent(notYet);
  expect(screen.recorded).toEqual([
    ["purchase_started", { period: "monthly" }],
    ["purchase_failed", {}],
    ["purchases_restored", {}],
  ]);
});

test("Try again waits while the store's sheet is open", async () => {
  open();
  await page.getByRole("button", { name: "Restore finds nothing" }).click();
  await expect.element(retry()).toBeEnabled();
  await page.getByRole("button", { name: "Open the store's sheet" }).click();
  await expect.element(retry()).toBeDisabled();
  await page.getByRole("button", { name: "Close the store's sheet" }).click();
  await expect.element(retry()).toBeEnabled();
});

test("returning to a previous account waits for a fresh store login, including after a failure", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  async function session(id: string | null) {
    await client.query(
      sessionQueryOptions(
        {
          session: async () => (id ? sessionFor(id) : null),
        },
        "example",
      ),
    );
  }
  const buy = page.getByRole("button", { name: "Buy yearly" });
  const restore = page.getByRole("button", { name: "Restore", exact: true });
  for (const account of ["A", "B"]) {
    await session(account);
    open({ client, account });
    await expect.element(buy).toBeVisible();
    render(null);
    await expect.element(buy).not.toBeInTheDocument();
    await session(null);
  }
  await session("A");
  const login = Promise.withResolvers<void>();
  let calls = 0;
  open({
    client,
    account: "A",
    logIn: async () => {
      if (++calls === 1) await login.promise;
    },
  });
  await expect.poll(() => calls).toBe(1);
  expect(buy.query()).toBeNull();
  expect(restore.query()).toBeNull();
  login.reject(new Error("offline"));
  await expect.element(retry()).toBeVisible();
  expect(restore.query()).toBeNull();
  await retry().click();
  await expect.element(buy).toBeVisible();
  await expect.element(restore).toBeVisible();
  expect(calls).toBe(2);
});

test("shows no plans to someone signed out", async () => {
  open({ account: null });
  await expect.element(page.getByLabelText("Example")).toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Buy yearly" })).not.toBeInTheDocument();
});
