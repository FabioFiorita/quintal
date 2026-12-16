import { beforeEach, describe, expect, test } from "vitest";
import type { TastikClient } from "../../../client.ts";
import type { TastikClientSources } from "./local.ts";
import { onePixelPng, rejectsWith, testLimits } from "./testing.ts";

export interface SharingPeople {
  person(email: string, name: string): Promise<TastikClient>;
  unverified(email: string): Promise<{ client: TastikClient; verify(): Promise<void> }>;
  lapse(person: TastikClient, stillSubscribed: TastikClient[]): Promise<void>;
}

export function watch(client: TastikClient, listId: string) {
  let heard = 0;
  const waiting = new Set<{ count: number; resolve: () => void }>();
  let ended = false;
  const stop = client.watchList(listId, {
    changed() {
      heard += 1;
      for (const entry of waiting) {
        if (heard < entry.count) continue;
        waiting.delete(entry);
        entry.resolve();
      }
    },
    ended() {
      ended = true;
    },
  });
  return {
    stop,
    heard: () => heard,
    ended: () => ended,
    until: (count: number) =>
      new Promise<void>((resolve) => {
        if (heard >= count) resolve();
        else waiting.add({ count, resolve });
      }),
  };
}

export function testTastikSharing(
  name: string,
  freshPeople: (sources: TastikClientSources) => SharingPeople | Promise<SharingPeople>,
) {
  describe(name, () => {
    const start = "2026-01-01T00:00:00.000Z";
    const missing = "00000000-0000-4000-8000-999999999999";
    let people: SharingPeople;
    let ana: TastikClient;
    let bea: TastikClient;

    beforeEach(async () => {
      let sequence = 0;
      people = await freshPeople({
        limits: testLimits,
        now: () => start,
        newId: () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
      });
      ana = await people.person("ana@example.com", "Ana");
      bea = await people.person("bea@example.com", "Bea");
    });

    async function sharedList() {
      const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
      await ana.createItem(list.id, { id: ana.newId(), name: "Lemons" });
      const invitation = await ana.invite(list.id, { email: "bea@example.com" });
      return { list, invitation };
    }

    async function idOf(client: TastikClient) {
      const session = await client.session();
      if (!session) throw new Error("Not signed in.");
      return session.account.id;
    }

    test("an invited person sees the invitation, accepts it, and edits the list with the owner", async () => {
      const { list, invitation } = await sharedList();
      expect(invitation).toEqual({
        id: expect.any(String),
        email: "bea@example.com",
        createdAt: start,
      });
      expect(await ana.pendingInvitations(list.id)).toEqual([invitation]);
      expect(await bea.receivedInvitations()).toEqual([
        {
          id: invitation.id,
          createdAt: start,
          list: { id: list.id, name: "Groceries", kind: "simple", icon: "list", color: "stone" },
          from: { name: "Ana", email: "ana@example.com" },
        },
      ]);
      expect(await bea.listLists()).toEqual([]);
      expect((await ana.listLists())[0]).toMatchObject({ role: "owner", shared: true });
      expect(await ana.getList(list.id)).toMatchObject({ role: "owner", shared: true });

      const accepted = await bea.acceptInvitation(invitation.id);
      expect(accepted).toMatchObject({ id: list.id, role: "editor", shared: true, itemCount: 1 });
      expect(await bea.receivedInvitations()).toEqual([]);
      expect(await ana.pendingInvitations(list.id)).toEqual([]);
      expect(await bea.listLists()).toEqual([accepted]);

      const members = [
        { id: await idOf(ana), name: "Ana", email: "ana@example.com", role: "owner" },
        { id: await idOf(bea), name: "Bea", email: "bea@example.com", role: "editor" },
      ];
      expect((await ana.getList(list.id)).members).toEqual(members);
      expect((await bea.getList(list.id)).members).toEqual(members);

      const added = await bea.createItem(list.id, { id: bea.newId(), name: "Eggs" });
      expect(added.addedBy).toBe(await idOf(bea));
      const seen = await ana.getList(list.id);
      expect(seen.items.map((item) => [item.name, item.addedBy])).toEqual([
        ["Lemons", await idOf(ana)],
        ["Eggs", await idOf(bea)],
      ]);
      await bea.updateItem(list.id, added.id, { done: true });
      expect((await ana.getList(list.id)).doneCount).toBe(1);
      expect((await bea.search("lemon")).results).toEqual([
        expect.objectContaining({ match: "item", list: expect.objectContaining({ id: list.id }) }),
      ]);
    });

    test("a declined invitation disappears for both people", async () => {
      const { list, invitation } = await sharedList();
      await bea.declineInvitation(invitation.id);
      expect(await bea.receivedInvitations()).toEqual([]);
      expect(await ana.pendingInvitations(list.id)).toEqual([]);
      expect((await ana.listLists())[0]?.shared).toBe(false);
      await rejectsWith(bea.acceptInvitation(invitation.id), 404, "invitation_not_found");
    });

    test("only the invited address can accept or decline", async () => {
      const { invitation } = await sharedList();
      const cora = await people.person("cora@example.com", "Cora");
      expect(await cora.receivedInvitations()).toEqual([]);
      await rejectsWith(cora.acceptInvitation(invitation.id), 404, "invitation_not_found");
      await rejectsWith(cora.declineInvitation(invitation.id), 404, "invitation_not_found");
      await rejectsWith(bea.acceptInvitation(missing), 404, "invitation_not_found");
    });

    test("editors change items and tags, and only the owner changes the list or its sharing", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      const tag = await bea.createTag(list.id, { id: bea.newId(), name: "Fruit" });
      await bea.bulkItems(list.id, { action: "complete" });
      await bea.updateListPreferences(list.id, { showCompleted: false });
      expect((await ana.getList(list.id)).preferences.showCompleted).toBe(true);
      expect((await ana.getList(list.id)).tags).toEqual([tag]);
      await rejectsWith(bea.updateList(list.id, { name: "Mine now" }), 403, "forbidden");
      await rejectsWith(bea.updateList(list.id, { kind: "kanban" }), 403, "forbidden");
      await rejectsWith(bea.deleteList(list.id), 403, "forbidden");
      await rejectsWith(bea.invite(list.id, { email: "cora@example.com" }), 403, "forbidden");
      await rejectsWith(bea.pendingInvitations(list.id), 403, "forbidden");
      await rejectsWith(bea.stopSharing(list.id), 403, "forbidden");
      await rejectsWith(bea.removeCollaborator(list.id, await idOf(ana)), 403, "forbidden");
      expect((await ana.getList(list.id)).name).toBe("Groceries");
    });

    test("someone not on a list hears it doesn't exist before any id, version, limit or role check", async () => {
      const full = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
      const other = await ana.createList({ id: ana.newId(), name: "Travel", kind: "simple" });
      const passport = await ana.createItem(other.id, { id: ana.newId(), name: "Passport" });
      let lemons = passport;
      for (let index = 0; index < testLimits.itemsPerList; index++) {
        lemons = await ana.createItem(full.id, { id: ana.newId(), name: `Lemons ${index}` });
      }
      await rejectsWith(
        bea.createItem(full.id, { id: bea.newId(), name: "Eggs" }),
        404,
        "list_not_found",
      );
      await rejectsWith(
        bea.createItem(full.id, { id: passport.id, name: "Eggs" }),
        404,
        "list_not_found",
      );
      await rejectsWith(
        bea.updateItem(full.id, lemons.id, { name: "Limes", version: lemons.version + 1 }),
        404,
        "list_not_found",
      );
      await rejectsWith(bea.updateItem(full.id, lemons.id, { done: true }), 404, "list_not_found");
      await rejectsWith(bea.updateList(full.id, { name: "Mine now" }), 404, "list_not_found");
      expect((await ana.getList(full.id)).items.at(-1)).toEqual(lemons);
    });

    test("a removed editor loses the list, and their later changes to it are refused", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      const beaId = await idOf(bea);
      await rejectsWith(ana.removeCollaborator(list.id, missing), 404, "collaborator_not_found");
      await ana.removeCollaborator(list.id, beaId);
      await rejectsWith(bea.getList(list.id), 404, "list_not_found");
      await rejectsWith(
        bea.createItem(list.id, { id: bea.newId(), name: "Queued offline" }),
        404,
        "list_not_found",
      );
      expect(await bea.listLists()).toEqual([]);
      const kept = await ana.getList(list.id);
      expect(kept.items.map((item) => item.name)).toEqual(["Lemons"]);
      expect(kept.members.map((member) => member.role)).toEqual(["owner"]);
      expect(kept.shared).toBe(false);
    });

    test("an editor leaves and the owner keeps the list unchanged; the owner can't leave", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await bea.createItem(list.id, { id: bea.newId(), name: "Eggs" });
      await bea.leaveList(list.id);
      expect(await bea.listLists()).toEqual([]);
      expect((await ana.getList(list.id)).items.map((item) => item.name)).toEqual([
        "Lemons",
        "Eggs",
      ]);
      await rejectsWith(ana.leaveList(list.id), 403, "forbidden");
      await rejectsWith(bea.leaveList(list.id), 404, "list_not_found");
    });

    test("an editor attaches a file to a shared item, and the owner sees and downloads it; previews follow the same access", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      const [lemons] = (await bea.getList(list.id)).items;
      const receipt = await bea.addAttachment(list.id, lemons!.id, {
        id: bea.newId(),
        name: "receipt.png",
        file: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
      });
      expect(receipt.addedBy).toBe(await idOf(bea));
      expect((await ana.getList(list.id)).attachments).toEqual([receipt]);
      const file = await ana.attachmentFile(list.id, lemons!.id, receipt.id);
      expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([1, 2, 3]);
      const photo = await ana.addAttachment(list.id, lemons!.id, {
        id: ana.newId(),
        name: "lemons.png",
        file: new Blob([onePixelPng], { type: "image/png" }),
      });
      expect((await bea.attachmentThumbnail(list.id, lemons!.id, photo.id)).size).toBeGreaterThan(
        0,
      );
      await ana.removeCollaborator(list.id, await idOf(bea));
      await rejectsWith(bea.attachmentFile(list.id, lemons!.id, receipt.id), 404, "list_not_found");
      await rejectsWith(
        bea.attachmentThumbnail(list.id, lemons!.id, photo.id),
        404,
        "list_not_found",
      );
    });

    test("an invited person without a subscription accepts and edits a subscribed owner's list for free", async () => {
      await people.lapse(bea, [ana]);
      const { list, invitation } = await sharedList();
      expect((await bea.receivedInvitations()).map((entry) => entry.id)).toEqual([invitation.id]);
      await bea.acceptInvitation(invitation.id);
      const [lemons] = (await bea.getList(list.id)).items;
      const eggs = await bea.createItem(list.id, { id: bea.newId(), name: "Eggs" });
      await bea.updateItem(list.id, eggs.id, { name: "Free-range eggs", version: eggs.version });
      await bea.updateItem(list.id, lemons!.id, { done: true });
      await bea.moveItem(list.id, eggs.id, { before: lemons!.id });
      const copy = await bea.duplicateItem(list.id, eggs.id, { id: bea.newId() });
      await bea.deleteItem(list.id, copy.id);
      const tag = await bea.createTag(list.id, { id: bea.newId(), name: "Fruit" });
      await bea.renameTag(list.id, tag.id, { name: "Citrus" });
      await bea.bulkItems(list.id, { action: "tag", itemIds: [lemons!.id], tagId: tag.id });
      await bea.bulkItems(list.id, { action: "reopen" });
      await bea.updateListPreferences(list.id, { showCompleted: false });
      const receipt = await bea.addAttachment(list.id, lemons!.id, {
        id: bea.newId(),
        name: "receipt.png",
        file: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
      });
      await bea.deleteAttachment(list.id, lemons!.id, receipt.id);
      await bea.deleteTag(list.id, tag.id);
      const seen = await ana.getList(list.id);
      expect(seen.items.map((item) => [item.name, item.tagId])).toEqual([
        ["Free-range eggs", null],
        ["Lemons", null],
      ]);
      expect(seen.doneCount).toBe(0);
      expect(seen.tags).toEqual([]);
      expect(seen.attachments).toEqual([]);
      await bea.leaveList(list.id);
      expect(await bea.listLists()).toEqual([]);
    });

    test("an invited person without a subscription declines an invitation", async () => {
      await people.lapse(bea, [ana]);
      const { list, invitation } = await sharedList();
      await bea.declineInvitation(invitation.id);
      expect(await bea.receivedInvitations()).toEqual([]);
      expect(await ana.pendingInvitations(list.id)).toEqual([]);
    });

    test("an editor without a subscription still subscribes for lists of their own, copies and sharing", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await people.lapse(bea, [ana]);
      for (const change of [
        () => bea.createList({ id: bea.newId(), name: "Trip", kind: "simple" }),
        () => bea.duplicateList(list.id, { id: bea.newId(), name: "Groceries Copy" }),
        () => bea.invite(list.id, { email: "cora@example.com" }),
      ]) {
        await rejectsWith(change(), 402, "subscription_required");
      }
      expect((await bea.listLists()).map((entry) => entry.id)).toEqual([list.id]);
    });

    test("when the owner's subscription lapses, the shared list is read-only for everyone on it, and only the owner is asked to subscribe", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await people.lapse(ana, [bea]);
      const [lemons] = (await bea.getList(list.id)).items;
      for (const change of [
        () => bea.createItem(list.id, { id: bea.newId(), name: "Eggs" }),
        () => bea.updateItem(list.id, lemons!.id, { done: true }),
        () => bea.createTag(list.id, { id: bea.newId(), name: "Fruit" }),
        () =>
          bea.addAttachment(list.id, lemons!.id, {
            id: bea.newId(),
            name: "receipt.png",
            file: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
          }),
      ]) {
        await rejectsWith(change(), 402, "owner_subscription_required");
      }
      await rejectsWith(
        ana.createItem(list.id, { id: ana.newId(), name: "Eggs" }),
        402,
        "subscription_required",
      );
      expect((await bea.getList(list.id)).items.map((item) => item.name)).toEqual(["Lemons"]);
      const trip = await bea.createList({ id: bea.newId(), name: "Trip", kind: "simple" });
      await bea.createItem(trip.id, { id: bea.newId(), name: "Passport" });
      await bea.leaveList(list.id);
      expect((await bea.listLists()).map((entry) => entry.name)).toEqual(["Trip"]);
    });

    test("someone not on a lapsed owner's list hears it doesn't exist, not that it needs a subscription", async () => {
      const { list } = await sharedList();
      await people.lapse(ana, [bea]);
      await rejectsWith(
        bea.createItem(list.id, { id: bea.newId(), name: "Eggs" }),
        404,
        "list_not_found",
      );
    });

    test("a lapsed owner can remove an editor but cannot invite anyone", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await people.lapse(ana, [bea]);
      await rejectsWith(
        ana.invite(list.id, { email: "cy@example.com" }),
        402,
        "subscription_required",
      );
      await ana.removeCollaborator(list.id, await idOf(bea));
      await rejectsWith(bea.getList(list.id), 404, "list_not_found");
    });

    test("a lapsed owner can see and cancel a pending invitation", async () => {
      const { list, invitation } = await sharedList();
      await people.lapse(ana, [bea]);
      expect(await ana.pendingInvitations(list.id)).toEqual([invitation]);
      await ana.cancelInvitation(list.id, invitation.id);
      await rejectsWith(bea.acceptInvitation(invitation.id), 404, "invitation_not_found");
    });

    test("a lapsed owner can stop sharing with editors and invitees together", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await ana.invite(list.id, { email: "cy@example.com" });
      await people.lapse(ana, [bea]);
      await ana.stopSharing(list.id);
      await rejectsWith(bea.getList(list.id), 404, "list_not_found");
      expect(await ana.pendingInvitations(list.id)).toEqual([]);
    });

    test("an invitation from a lapsed owner can be declined but cannot grant access", async () => {
      const { list, invitation } = await sharedList();
      await people.lapse(ana, [bea]);
      await rejectsWith(bea.acceptInvitation(invitation.id), 402, "owner_subscription_required");
      await rejectsWith(bea.getList(list.id), 404, "list_not_found");
      await bea.declineInvitation(invitation.id);
      expect(await ana.pendingInvitations(list.id)).toEqual([]);
    });

    test("the owner cancels a pending invitation", async () => {
      const { list, invitation } = await sharedList();
      await ana.cancelInvitation(list.id, invitation.id);
      expect(await bea.receivedInvitations()).toEqual([]);
      await rejectsWith(ana.cancelInvitation(list.id, invitation.id), 404, "invitation_not_found");
    });

    test("stopping sharing removes every editor and invitation at once", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await ana.invite(list.id, { email: "cora@example.com" });
      await ana.stopSharing(list.id);
      const detail = await ana.getList(list.id);
      expect(detail.members.map((member) => member.email)).toEqual(["ana@example.com"]);
      expect(detail.shared).toBe(false);
      expect(await ana.pendingInvitations(list.id)).toEqual([]);
      expect(await bea.listLists()).toEqual([]);
    });

    test("Shared with me and Shared by me come from each list's role", async () => {
      const { invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      const beas = await bea.createList({ id: bea.newId(), name: "Trip", kind: "simple" });
      await bea.invite(beas.id, { email: "ana@example.com" });
      const [received] = await ana.receivedInvitations();
      if (!received) throw new Error("Ana has no invitation.");
      await ana.acceptInvitation(received.id);
      const lists = await ana.listLists();
      expect(lists.filter((list) => list.role === "editor").map((list) => list.name)).toEqual([
        "Trip",
      ]);
      expect(
        lists.filter((list) => list.role === "owner" && list.shared).map((list) => list.name),
      ).toEqual(["Groceries"]);
    });

    test("an invitation goes once to each new address, up to the list's limit", async () => {
      const { list, invitation } = await sharedList();
      expect(await ana.invite(list.id, { email: "BEA@Example.com" })).toEqual(invitation);
      await rejectsWith(ana.invite(list.id, { email: "ana@example.com" }), 409, "already_on_list");
      await rejectsWith(ana.invite(list.id, { email: "not an email" }), 400, "invalid_input");
      await ana.invite(list.id, { email: "cora@example.com" });
      await rejectsWith(
        ana.invite(list.id, { email: "dora@example.com" }),
        409,
        "collaborator_limit_reached",
      );
      await bea.acceptInvitation(invitation.id);
      await ana.cancelInvitation(
        list.id,
        (await ana.pendingInvitations(list.id))[0]?.id ?? missing,
      );
      await rejectsWith(ana.invite(list.id, { email: "bea@example.com" }), 409, "already_on_list");
      await rejectsWith(ana.invite(missing, { email: "cora@example.com" }), 404, "list_not_found");
    });

    test("deleting an account takes it off shared lists and deletes the lists it shared", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await bea.createItem(list.id, { id: bea.newId(), name: "Eggs" });
      const trip = await bea.createList({ id: bea.newId(), name: "Trip", kind: "simple" });
      await bea.invite(trip.id, { email: "ana@example.com" });
      const [received] = await ana.receivedInvitations();
      await ana.acceptInvitation(received?.id ?? missing);
      await bea.deleteAccount();
      const kept = await ana.getList(list.id);
      expect(kept.members.map((member) => member.email)).toEqual(["ana@example.com"]);
      expect(kept.items.map((item) => [item.name, item.addedBy])).toEqual([
        ["Lemons", await idOf(ana)],
        ["Eggs", null],
      ]);
      expect((await ana.listLists()).map((entry) => entry.name)).toEqual(["Groceries"]);
    });

    test("an unverified email can't invite or be invited until the link is opened", async () => {
      const cora = await people.unverified("cora@example.com");
      const list = await cora.client.createList({
        id: cora.client.newId(),
        name: "Party",
        kind: "simple",
      });
      await rejectsWith(
        cora.client.invite(list.id, { email: "ana@example.com" }),
        403,
        "email_not_verified",
      );
      const groceries = await ana.createList({
        id: ana.newId(),
        name: "Groceries",
        kind: "simple",
      });
      const invitation = await ana.invite(groceries.id, { email: "cora@example.com" });
      expect(await cora.client.receivedInvitations()).toEqual([]);
      await rejectsWith(cora.client.acceptInvitation(invitation.id), 403, "email_not_verified");
      await cora.verify();
      expect((await cora.client.receivedInvitations()).map((entry) => entry.id)).toEqual([
        invitation.id,
      ]);
      await cora.client.acceptInvitation(invitation.id);
      expect(await cora.client.invite(list.id, { email: "ana@example.com" })).toMatchObject({
        email: "ana@example.com",
      });
    });

    test("an open list hears when it connects and each change after, until its person is removed", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      const anas = watch(ana, list.id);
      await anas.until(1);
      const eggs = await bea.createItem(list.id, { id: bea.newId(), name: "Eggs" });
      await anas.until(2);
      await bea.updateItem(list.id, eggs.id, { done: true });
      await anas.until(3);

      const beas = watch(bea, list.id);
      await beas.until(1);
      await ana.removeCollaborator(list.id, await idOf(bea));
      await beas.until(2);
      await anas.until(4);
      expect(beas.ended()).toBe(true);
      await rejectsWith(bea.getList(list.id), 404, "list_not_found");
      await ana.createItem(list.id, { id: ana.newId(), name: "Bread" });
      await anas.until(5);
      expect(beas.heard()).toBe(2);
      expect(anas.ended()).toBe(false);
      anas.stop();
      beas.stop();
    });

    test("an open list hears when a file is attached or deleted", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      const [lemons] = (await bea.getList(list.id)).items;
      const anas = watch(ana, list.id);
      await anas.until(1);
      const receipt = await bea.addAttachment(list.id, lemons!.id, {
        id: bea.newId(),
        name: "receipt.png",
        file: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
      });
      await anas.until(2);
      await bea.deleteAttachment(list.id, lemons!.id, receipt.id);
      await anas.until(3);
      anas.stop();
    });

    test("a lapsed editor's open list still hears the owner's changes", async () => {
      const { list, invitation } = await sharedList();
      await bea.acceptInvitation(invitation.id);
      await people.lapse(bea, [ana]);
      const beas = watch(bea, list.id);
      await beas.until(1);
      await ana.createItem(list.id, { id: ana.newId(), name: "Eggs" });
      await beas.until(2);
      expect(beas.ended()).toBe(false);
      beas.stop();
    });

    test("someone without the list hears nothing about it", async () => {
      const { list } = await sharedList();
      const beas = watch(bea, list.id);
      const anas = watch(ana, list.id);
      await anas.until(1);
      await ana.createItem(list.id, { id: ana.newId(), name: "Bread" });
      await anas.until(2);
      expect(beas.heard()).toBe(0);
      anas.stop();
      beas.stop();
    });
  });
}
