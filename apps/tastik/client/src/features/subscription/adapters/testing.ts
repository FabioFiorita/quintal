import { describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";

export interface SubscriptionSetup {
  client: TastikClient;
  subscribe: () => void | Promise<void>;
}

export function testTastikSubscription(
  name: string,
  signedInWithoutSubscription: () => Promise<SubscriptionSetup>,
) {
  describe(name, () => {
    test("an account without a subscription can't open or change lists", async () => {
      const { client } = await signedInWithoutSubscription();
      expect(await client.subscription()).toEqual({ active: false, expiresAt: null });
      await rejectsWith(client.listLists(), 402, "subscription_required");
      await rejectsWith(
        client.createList({ id: client.newId(), name: "Packing", kind: "simple" }),
        402,
        "subscription_required",
      );
    });

    test("a change asks for sign-in, then a subscription, before saying whether the list exists", async () => {
      const { client } = await signedInWithoutSubscription();
      const missing = "00000000-0000-4000-8000-999999999999";
      await rejectsWith(
        client.createItem(missing, { id: client.newId(), name: "Passport" }),
        402,
        "subscription_required",
      );
      await rejectsWith(
        client.updateItem(missing, missing, { done: true }),
        402,
        "subscription_required",
      );
      await client.signOut();
      await rejectsWith(
        client.createItem(missing, { id: client.newId(), name: "Passport" }),
        401,
        "not_signed_in",
      );
      await rejectsWith(client.updateItem(missing, missing, { done: true }), 401, "not_signed_in");
    });

    test("subscribing opens lists as soon as the subscription is checked again", async () => {
      const { client, subscribe } = await signedInWithoutSubscription();
      await rejectsWith(client.listLists(), 402, "subscription_required");
      await subscribe();
      expect(await client.subscription()).toMatchObject({ active: true });
      expect(await client.listLists()).toEqual([]);
    });

    test("a subscriber learns where to manage the subscription", async () => {
      const { client, subscribe } = await signedInWithoutSubscription();
      expect(await client.subscriptionManagement()).toEqual({
        store: null,
        renews: false,
        url: null,
      });
      await subscribe();
      expect(await client.subscriptionManagement()).toEqual({
        store: "app_store",
        renews: true,
        url: "https://apps.apple.com/account/subscriptions",
      });
    });

    test("asks for a sign-in before checking a subscription", async () => {
      const { client } = await signedInWithoutSubscription();
      await client.signOut();
      await rejectsWith(client.subscription(), 401, "not_signed_in");
      await rejectsWith(client.subscriptionManagement(), 401, "not_signed_in");
    });
  });
}
