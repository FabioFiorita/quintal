import type { List, ListDetail } from "@tastik/contracts";
import { isDone, newListPreferences } from "@tastik/contracts/rules";
import { attachmentOf } from "../../attachments/domain.ts";
import { ListsError, type ListsContext } from "../model.pure.ts";

export async function accessibleList({ store, accountId }: ListsContext, listId: string) {
  const list = await store.list(accountId, listId);
  if (!list) throw new ListsError("list_not_found");
  return list;
}

export async function listOwner({ store, accountId }: ListsContext, listId: string) {
  const ownerId = await store.listOwner(accountId, listId);
  if (ownerId === undefined) throw new ListsError("list_not_found");
  return ownerId;
}

export async function ownersList(context: ListsContext, listId: string) {
  const list = await accessibleList(context, listId);
  if (list.role !== "owner") throw new ListsError("forbidden");
  return list;
}

export async function accessibleRecords({ store, accountId }: ListsContext, listId: string) {
  const found = await store.listRecords(accountId, listId);
  if (!found) throw new ListsError("list_not_found");
  return found;
}

export async function getList(context: ListsContext, listId: string): Promise<ListDetail> {
  const detail = await context.store.listDetail(context.accountId, listId);
  if (!detail) throw new ListsError("list_not_found");
  const { list, items, tags, attachments, preferences, members } = detail;
  return {
    ...list,
    itemCount: items.length,
    doneCount: items.filter(isDone).length,
    items,
    tags,
    attachments: attachments.map(attachmentOf),
    preferences: preferences ?? newListPreferences,
    members,
  };
}

function summaryOf({
  items: _items,
  tags: _tags,
  attachments: _attachments,
  preferences: _preferences,
  members: _members,
  ...summary
}: ListDetail): List {
  return summary;
}

export async function listSummary(context: ListsContext, listId: string) {
  return summaryOf(await getList(context, listId));
}
