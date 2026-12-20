import {
  isV4FreeKind,
  normalizeV4Import,
  v4ActiveListsSchema,
  v4ImportPayloadSchema,
  v4ImportReceiptSchema,
  v4ImportResultSchema,
  v4InitialLists,
} from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { checked, fail, parse } from "../../lists/adapters/local-answers.ts";
import { requireListRoom } from "../../lists/adapters/local-lists.ts";
import type { LocalSession } from "../../lists/adapters/local-session.ts";
import { ownedLists, v4Selection, type StoredList } from "../../lists/adapters/local-world.ts";
import { recordOf } from "../../lists/items.ts";

export function localV4Import(
  session: LocalSession,
): Pick<TastikClient, "v4ImportReceipt" | "v4ActiveLists" | "setV4ActiveLists" | "importV4Data"> {
  const { world, begin, beginRead, now, newId } = session;
  return {
    async v4ImportReceipt(signal) {
      const me = await beginRead("v4ImportReceipt", signal);
      const receipt = world.v4Imports.get(me.id)?.receipt;
      return receipt ? checked(v4ImportReceiptSchema, receipt) : null;
    },
    async v4ActiveLists(signal) {
      const me = await beginRead("v4ActiveLists", signal);
      const selected = v4Selection(world, me.id);
      return selected ? checked(v4ActiveListsSchema, { listIds: selected.listIds }) : null;
    },
    async setV4ActiveLists(input) {
      const me = await begin("setV4ActiveLists");
      const { listIds } = parse(v4ActiveListsSchema, input);
      const selected = v4Selection(world, me.id);
      if (!selected) fail(402, "subscription_required");
      const free = ownedLists(world, me.id).filter((list) => isV4FreeKind(list.kind));
      if (!listIds.every((id) => free.some((list) => list.id === id))) fail(400, "invalid_input");
      selected.listIds = listIds;
      return checked(v4ActiveListsSchema, { listIds });
    },
    async importV4Data(input) {
      const me = await begin("importV4Data");
      const plan = normalizeV4Import(parse(v4ImportPayloadSchema, input));
      const first = world.v4Imports.get(me.id)?.receipt;
      if (first) return checked(v4ImportResultSchema, { ...first, alreadyImported: true });
      requireListRoom(session, me, plan.lists.length);
      const imported = plan.lists.map(({ preferences, tags: names, items, ...settings }) => {
        const id = newId();
        const tags = names.map((name) => ({ id: newId(), name }));
        const records = items.map(({ tag, ...item }) =>
          recordOf({
            ...item,
            id: newId(),
            listId: id,
            tagId: tag === null ? null : tags[tag]!.id,
            addedBy: me.id,
            version: 1,
          }),
        );
        const list: StoredList = {
          ...settings,
          id,
          owner: me.id,
          editors: [],
          invitations: [],
          attachments: [],
          preferences: { [me.id]: preferences },
          tags,
          records,
        };
        return list;
      });
      const receipt = { importedAt: now(), ...plan.counts };
      world.v4Imports.set(me.id, { receipt, listIds: v4InitialLists(imported) });
      world.lists = [...imported.reverse(), ...world.lists];
      return checked(v4ImportResultSchema, { ...receipt, alreadyImported: false });
    },
  };
}
