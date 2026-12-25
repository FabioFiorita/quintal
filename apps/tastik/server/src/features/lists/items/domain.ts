import type {
  BulkItems,
  Item,
  ItemChanges,
  ItemKind,
  ListDetail,
  NewItem,
  Stage,
} from "@tastik/contracts";
import {
  bulkChanged,
  changedRecord,
  duplicatedItem,
  isEdit,
  itemOf,
  newItem,
} from "@tastik/contracts/rules";
import { accessibleList, accessibleRecords, getList } from "../access/domain.ts";
import { ListsError, type ListsContext } from "../model.pure.ts";
import { requireTag } from "../tags/domain.ts";
import { freshItems, kindIn, refuseFieldsOutside } from "./records.pure.ts";

async function accessibleItem(context: ListsContext, listId: string, itemId: string) {
  const { list, records } = await accessibleRecords(context, listId);
  const index = records.findIndex((entry) => entry.id === itemId);
  const record = records[index];
  if (!record) throw new ListsError("item_not_found");
  return { list, records, record, next: records[index + 1] };
}

async function replayedAdd(
  context: ListsContext,
  listId: string,
  itemId: string,
  existingList: string | undefined,
) {
  if (existingList === undefined) return undefined;
  if (existingList !== listId) throw new ListsError("id_taken");
  return itemOf((await accessibleItem(context, listId, itemId)).record);
}

async function ensureRoomForItems({ store, limits }: ListsContext, listId: string, adding = 1) {
  if ((await store.countItems(listId)) + adding > limits.itemsPerList) {
    throw new ListsError("item_limit_reached");
  }
}

export async function createItem(
  context: ListsContext,
  listId: string,
  input: ItemChanges & { id: string; name: string; kind?: ItemKind; before?: string | null },
) {
  const { store, limits, accountId } = context;
  const { id, kind: requested, name, before = null, ...fields } = input;
  const tagId = fields.tagId ?? null;
  const found = await store.itemAddition(accountId, listId, id, tagId);
  if (!found) throw new ListsError("list_not_found");
  const { list, itemListId, itemCount, tagListId } = found;
  const kind = kindIn(list.kind, requested, fields);
  if (tagId !== null && tagListId !== listId) throw new ListsError("tag_not_found");
  const replayed = await replayedAdd(context, listId, id, itemListId);
  if (replayed) return { item: replayed, created: false };
  if (itemCount >= limits.itemsPerList) throw new ListsError("item_limit_reached");
  const createdAt = context.now();
  const item = newItem({ id, listId, kind, name, addedBy: accountId, createdAt }, fields);
  await store.insertItem(item, before);
  return { item, created: true };
}

export async function listWithRoomForItems(context: ListsContext, listId: string, tagId?: string) {
  const list = await accessibleList(context, listId);
  await requireTag(context, listId, tagId);
  await ensureRoomForItems(context, listId);
  return { list, tags: await context.store.tags(listId) };
}

export async function addItems(
  context: ListsContext,
  listId: string,
  newItems: NewItem[],
): Promise<Item[]> {
  const list = await accessibleList(context, listId);
  const createdAt = context.now();
  const items = freshItems(context, list, newItems, createdAt);
  await ensureRoomForItems(context, listId, items.length);
  await context.store.insertItems(listId, items, createdAt);
  return items;
}

export async function duplicateItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  input: { id: string },
): Promise<Item> {
  const { record, next } = await accessibleItem(context, listId, itemId);
  const replayed = await replayedAdd(
    context,
    listId,
    input.id,
    await context.store.itemListId(input.id),
  );
  if (replayed) return replayed;
  await ensureRoomForItems(context, listId);
  const copy = duplicatedItem(itemOf(record), {
    id: input.id,
    addedBy: context.accountId,
    createdAt: context.now(),
  });
  await context.store.insertItem(copy, next?.id ?? null);
  return copy;
}

export async function updateItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  changes: ItemChanges & { kind?: ItemKind; version?: number },
): Promise<Item> {
  const { list, record } = await accessibleItem(context, listId, itemId);
  const { kind = record.kind, version, ...fields } = changes;
  if (isEdit(changes)) {
    if (version === undefined) throw new ListsError("invalid_input");
    if (version !== record.version) throw new ListsError("item_changed");
  }
  await requireTag(context, listId, fields.tagId);
  if (kind !== record.kind && list.kind !== "multi") throw new ListsError("item_kind_not_allowed");
  refuseFieldsOutside(kind, fields);
  const next = { ...changedRecord(record, changes), updatedAt: context.now() };
  await context.store.updateItem(next);
  return itemOf(next);
}

export async function moveItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  move: { before: string | null; stage?: Stage },
): Promise<ListDetail> {
  const { records, record } = await accessibleItem(context, listId, itemId);
  if (move.stage !== undefined && record.kind !== "kanban") throw new ListsError("invalid_input");
  if (move.before === itemId) throw new ListsError("invalid_input");
  if (move.before !== null && !records.some((entry) => entry.id === move.before)) {
    throw new ListsError("item_not_found");
  }
  const next = { ...record, stage: move.stage ?? record.stage, updatedAt: context.now() };
  await context.store.moveItem(next, move.before);
  return getList(context, listId);
}

export async function deleteItem(context: ListsContext, listId: string, itemId: string) {
  await accessibleItem(context, listId, itemId);
  await context.store.deleteItem(listId, itemId, context.now());
}

export async function bulkChangeItems(
  context: ListsContext,
  listId: string,
  change: BulkItems,
): Promise<ListDetail> {
  const { records } = await accessibleRecords(context, listId);
  if (change.action === "tag") await requireTag(context, listId, change.tagId);
  const updatedAt = context.now();
  if (change.action === "undoAdd") {
    await context.store.undoAddition(listId, change.expected, updatedAt);
  } else if (change.action === "edit") {
    await context.store.editItems(listId, change.edits, updatedAt);
  } else {
    const after = records.map((record) => ({ record, next: bulkChanged(record, change) }));
    await context.store.applyItemChanges(listId, {
      updated: after.flatMap(({ record, next }) =>
        next === undefined || next === record ? [] : [{ ...next, updatedAt }],
      ),
      deleted: after.flatMap(({ record, next }) => (next === undefined ? [record.id] : [])),
      updatedAt,
    });
  }
  return getList(context, listId);
}
