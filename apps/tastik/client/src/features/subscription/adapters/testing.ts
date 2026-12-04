import { describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { rejectsWith } from "../../lists/adapters/testing.ts";

export interface SubscriptionSetup {
  client: TastikClient;
  subscribe: () => void | Promise<void>;
  lapse: () => void | Promise<void>;
}

export function testTastikSubscription(
  name: string,
  signedInWithoutSubscription: () => Promise<SubscriptionSetup>,
) {
  describe(name, () => {
    test("an account without a subscription reads its lists but can't change them", async () => {
      const { client } = await signedInWithoutSubscription();
      expect(await client.subscription()).toEqual({ active: false, expiresAt: null });
      expect(await client.listLists()).toEqual([]);
      await rejectsWith(
        client.createList({ id: client.newId(), name: "Packing", kind: "simple" }),
        402,
        "subscription_required",
      );
    });

    test("after a subscription lapses, the lists still read and every change asks for a subscription", async () => {
      const { client, subscribe, lapse } = await signedInWithoutSubscription();
      await subscribe();
      const list = await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
      const item = await client.createItem(list.id, { id: client.newId(), name: "Socks" });
      await lapse();
      expect(await client.subscription()).toEqual({ active: false, expiresAt: null });

      expect((await client.listLists()).map(({ name }) => name)).toEqual(["Packing"]);
      expect((await client.getList(list.id)).items.map(({ name }) => name)).toEqual(["Socks"]);
      expect((await client.search("Socks")).results).toHaveLength(1);
      await client.preferences();
      expect(await client.updatePreferences({ lastListId: list.id })).toMatchObject({
        lastListId: list.id,
      });
      expect(await client.updateListPreferences(list.id, { showCompleted: false })).toMatchObject({
        showCompleted: false,
      });

      for (const change of [
        () => client.createList({ id: client.newId(), name: "Trip", kind: "simple" }),
        () => client.updateList(list.id, { name: "Packed" }),
        () => client.duplicateList(list.id, { id: client.newId(), name: "Packing copy" }),
        () => client.deleteList(list.id),
        () => client.createItem(list.id, { id: client.newId(), name: "Hat" }),
        () => client.updateItem(list.id, item.id, { version: item.version, done: true }),
        () => client.deleteItem(list.id, item.id),
        () => client.createTag(list.id, { id: client.newId(), name: "Clothes" }),
      ]) {
        await rejectsWith(change(), 402, "subscription_required");
      }
      expect((await client.getList(list.id)).items).toMatchObject([{ name: "Socks", done: false }]);
    });

    test("subscribing lets changes through as soon as the subscription is checked again", async () => {
      const { client, subscribe } = await signedInWithoutSubscription();
      await subscribe();
      expect(await client.subscription()).toMatchObject({ active: true });
      await client.createList({ id: client.newId(), name: "Packing", kind: "simple" });
      expect(await client.listLists()).toHaveLength(1);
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
