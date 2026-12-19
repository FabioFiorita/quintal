import { sessionQueryOptions } from "@quintal/auth/client";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { Pressable, Text } from "react-native";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Subscription } from "../contracts/schemas.ts";
import {
  StorePaywall,
  type PaywallProps,
  type PaywallVariables,
  type PlanChoice,
} from "./index.ts";
import { exampleWords } from "./testing/wording.ts";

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

const { render } = useScreenRoot();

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
        return answers.shift() ?? { active: false, expiresAt: null };
      },
    });
    return (
      <StorePaywall
        prefix="example"
        session={account ? sessionFor(account) : null}
        purchases={{ logIn, restore: async () => false, Paywall: StandInPaywall }}
        variables={variables}
        check={check}
        analytics={{
          purchaseStarted: ({ period }) => recorded.push(["started", period]),
          purchaseCompleted: (plan) => recorded.push(["completed", plan]),
          purchasesRestored: () => recorded.push(["restored"]),
          subscriptionChecked: ({ active }) => recorded.push(["checked", active]),
        }}
        onPurchased={() => recorded.push(["purchased"])}
        onSubscribed={() => recorded.push(["subscribed"])}
        translate={exampleWords}
        checkFailure={() => "Couldn't check."}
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
  const screen = open({ answers: [{ active: true, expiresAt: null }] });
  await page.getByRole("button", { name: "Buy yearly" }).click();
  await expect.poll(screen.checks).toBe(1);
  expect(screen.recorded).toEqual([
    ["started", "yearly"],
    ["completed", { period: "yearly", free_trial: true }],
    ["purchased"],
    ["subscribed"],
  ]);
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

test("a purchase the server can't see yet says so, and only counts as subscribed once it can", async () => {
  const screen = open({
    answers: [
      { active: false, expiresAt: null },
      { active: true, expiresAt: null },
    ],
  });
  await page.getByRole("button", { name: "Buy yearly" }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("No subscription yet.");
  expect(screen.recorded).not.toContainEqual(["subscribed"]);
  await page.getByRole("button", { name: "I already subscribed" }).click();
  await expect.poll(() => screen.recorded).toContainEqual(["subscribed"]);
});

test("says when a purchase or a restore fails, and a restore asks the server again", async () => {
  const screen = open();
  await page.getByRole("button", { name: "Fail" }).click();
  await expect
    .element(page.getByRole("alert"))
    .toHaveTextContent("The purchase didn't go through.");
  expect(screen.checks()).toBe(0);
  await page.getByRole("button", { name: "Restore fails" }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("Couldn't restore.");
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("No subscription yet.");
  expect(screen.recorded).toEqual([["started", "monthly"], ["restored"]]);
});

test("a restore that finds nothing says there's no subscription yet, without counting a restore or asking the server", async () => {
  const screen = open();
  await page.getByRole("button", { name: "Restore finds nothing" }).click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("No subscription yet.");
  expect(screen.checks()).toBe(0);
  expect(screen.recorded).toEqual([]);
});

test("Check again records the answer", async () => {
  const screen = open({
    answers: [
      { active: false, expiresAt: null },
      { active: true, expiresAt: null },
    ],
  });
  const checkAgain = page.getByRole("button", { name: "I already subscribed" });
  await checkAgain.click();
  await expect.element(page.getByRole("alert")).toHaveTextContent("No subscription yet.");
  await checkAgain.click();
  await expect
    .poll(() => screen.recorded)
    .toEqual([["checked", false], ["checked", true], ["subscribed"]]);
});

test("Check again is locked while it asks the server, so a second tap neither asks again nor records twice", async () => {
  let answer = () => {};
  const screen = open({
    answers: [{ active: true, expiresAt: null }],
    answered: new Promise<void>((resolve) => {
      answer = resolve;
    }),
  });
  const checkAgain = page.getByRole("button", { name: "I already subscribed" });
  await checkAgain.click();
  await expect.element(checkAgain).toHaveAttribute("aria-disabled", "true");
  await checkAgain.click({ force: true });
  answer();
  await expect.poll(() => screen.recorded).toEqual([["checked", true], ["subscribed"]]);
  expect(screen.checks()).toBe(1);
});

test("I already subscribed is locked while the store sells or restores, and unlocks when the store is done", async () => {
  const screen = open();
  const checkAgain = page.getByRole("button", { name: "I already subscribed" });
  await page.getByRole("button", { name: "Open the store's sheet" }).click();
  await expect.element(checkAgain).toHaveAttribute("aria-disabled", "true");
  await checkAgain.click({ force: true });
  await page.getByRole("button", { name: "Close the store's sheet" }).click();
  await expect.element(checkAgain).not.toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Start a restore" }).click();
  await expect.element(checkAgain).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Restore finds nothing" }).click();
  await expect.element(checkAgain).not.toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Fail" }).click();
  await expect.element(checkAgain).not.toHaveAttribute("aria-disabled", "true");
  expect(screen.checks()).toBe(0);
});

test("waits for the store to know the account, and offers a retry when it can't", async () => {
  let attempts = 0;
  open({
    logIn: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("offline");
    },
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect.element(page.getByRole("button", { name: "Buy yearly" })).toBeVisible();
});

test("returning to a previous account waits for a fresh store login, including after a failure", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  async function session(id: string | null) {
    await client.fetchQuery(
      sessionQueryOptions(
        {
          session: async () => (id ? sessionFor(id) : null),
        },
        { prefix: "example" },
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
  const retry = page.getByRole("button", { name: "Try again" });
  await expect.element(retry).toBeVisible();
  expect(restore.query()).toBeNull();
  await retry.click();
  await expect.element(buy).toBeVisible();
  await expect.element(restore).toBeVisible();
  expect(calls).toBe(2);
});

test("shows no plans to someone signed out", async () => {
  open({ account: null });
  await expect.element(page.getByLabelText("Example")).toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Buy yearly" })).not.toBeInTheDocument();
});
