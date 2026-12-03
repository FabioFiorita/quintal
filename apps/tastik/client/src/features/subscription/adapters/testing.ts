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

    test("subscribing opens lists as soon as the subscription is checked again", async () => {
      const { client, subscribe } = await signedInWithoutSubscription();
      await rejectsWith(client.listLists(), 402, "subscription_required");
      await subscribe();
      expect(await client.subscription()).toMatchObject({ active: true });
      expect(await client.listLists()).toEqual([]);
    });

    test("asks for a sign-in before checking a subscription", async () => {
      const { client } = await signedInWithoutSubscription();
      await client.signOut();
      await rejectsWith(client.subscription(), 401, "not_signed_in");
    });
  });
}
