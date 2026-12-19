import { expect, test } from "vitest";
import type { PlanPeriod } from "../contracts/codes.pure.ts";
import type { SubscriptionClient } from "./hooks.ts";

export interface SuitePlan {
  plan: PlanPeriod;
  trial?: boolean;
}

export interface SubscriptionSetup<Client> {
  client: Client;
  subscribe: (plan?: SuitePlan) => void | Promise<void>;
  lapse: () => void | Promise<void>;
}

export function testSubscriptionClient(
  signedInWithoutSubscription: () => Promise<
    SubscriptionSetup<SubscriptionClient & { signOut(): Promise<void> }>
  >,
  rejectsWith: (promise: Promise<unknown>, status: number, error: "not_signed_in") => Promise<void>,
) {
  test("a subscriber learns where to manage the subscription", async () => {
    const { client, subscribe } = await signedInWithoutSubscription();
    expect(await client.subscriptionManagement()).toEqual({
      store: null,
      renews: false,
      url: null,
      plan: null,
      trial: false,
    });
    await subscribe();
    expect(await client.subscriptionManagement()).toEqual({
      store: "app_store",
      renews: true,
      url: "https://apps.apple.com/account/subscriptions",
      plan: "yearly",
      trial: false,
    });
  });

  test("SET-1: a subscriber learns the plan, and whether it's in the free week", async () => {
    const { client, subscribe } = await signedInWithoutSubscription();
    await subscribe({ plan: "yearly", trial: true });
    expect(await client.subscriptionManagement()).toMatchObject({ plan: "yearly", trial: true });
    await subscribe({ plan: "monthly" });
    expect(await client.subscriptionManagement()).toMatchObject({ plan: "monthly", trial: false });
  });

  test("asks for a sign-in before checking a subscription", async () => {
    const { client } = await signedInWithoutSubscription();
    await client.signOut();
    await rejectsWith(client.subscription(), 401, "not_signed_in");
    await rejectsWith(client.subscriptionManagement(), 401, "not_signed_in");
  });
}
