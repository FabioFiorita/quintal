import type { PlanPeriod } from "@quintal/subscriptions/contracts";
import { describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import { onePixelPng, rejectsWith } from "../../lists/adapters/testing.ts";

export interface SuitePlan {
  plan: PlanPeriod;
  trial?: boolean;
}

export interface SubscriptionSetup {
  client: TastikClient;
  subscribe: (plan?: SuitePlan) => void | Promise<void>;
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

    test("a change inside a list asks for sign-in, then says whether the list exists, before asking for a subscription", async () => {
      const { client } = await signedInWithoutSubscription();
      const missing = "00000000-0000-4000-8000-999999999999";
      await rejectsWith(
        client.createItem(missing, { id: client.newId(), name: "Passport" }),
        404,
        "list_not_found",
      );
      await rejectsWith(client.updateItem(missing, missing, { done: true }), 404, "list_not_found");
      await rejectsWith(
        client.createList({ id: client.newId(), name: "Trip", kind: "simple" }),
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

    test("after a subscription lapses, attachments and their previews still download but can't be added or deleted", async () => {
      const { client, subscribe, lapse } = await signedInWithoutSubscription();
      await subscribe();
      const list = await client.createList({ id: client.newId(), name: "Trip", kind: "simple" });
      const item = await client.createItem(list.id, { id: client.newId(), name: "Tickets" });
      const ticket = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "ticket.png",
        file: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
      });
      const photo = await client.addAttachment(list.id, item.id, {
        id: client.newId(),
        name: "photo.png",
        file: new Blob([onePixelPng], { type: "image/png" }),
      });
      await lapse();

      const file = await client.attachmentFile(list.id, item.id, ticket.id);
      expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([1, 2, 3]);
      expect((await client.attachmentThumbnail(list.id, item.id, photo.id)).size).toBeGreaterThan(
        0,
      );
      await rejectsWith(
        client.addAttachment(list.id, item.id, {
          id: client.newId(),
          name: "receipt.png",
          file: new Blob([new Uint8Array([4])], { type: "image/png" }),
        }),
        402,
        "subscription_required",
      );
      await rejectsWith(
        client.deleteAttachment(list.id, item.id, ticket.id),
        402,
        "subscription_required",
      );
      expect((await client.getList(list.id)).attachments).toEqual([ticket, photo]);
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
      expect(await client.subscriptionManagement()).toMatchObject({
        plan: "monthly",
        trial: false,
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
