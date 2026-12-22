import { accessibleList, accessibleRecords, getList } from "../access/domain.ts";
import {
  ListsError,
  type BulkItems,
  type Item,
  type ItemChanges,
  type ItemKind,
  type ItemRecord,
  type ListDetail,
  type ListsContext,
  type NewItem,
  type Stage,
} from "../model.pure.ts";
import { requireTag } from "../tags/domain.ts";
import {
  convertedRecord,
  freshItem,
  freshItems,
  itemOf,
  kindIn,
  recordOf,
  refuseFieldsOutside,
  withChanges,
} from "./records.pure.ts";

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

async function ensureRoomForItems({ store, rules }: ListsContext, listId: string, adding = 1) {
  if ((await store.countItems(listId)) + adding > rules.limits.itemsPerList) {
    throw new ListsError("item_limit_reached");
  }
}

export async function createItem(
  context: ListsContext,
  listId: string,
  input: ItemChanges & { id: string; name: string; kind?: ItemKind },
) {
  const { store, rules } = context;
  const { id, kind: requested, name, ...fields } = input;
  const tagId = fields.tagId ?? null;
  const found = await store.itemAddition(context.accountId, listId, id, tagId);
  if (!found) throw new ListsError("list_not_found");
  const { list, itemListId, itemCount, tagListId } = found;
  const kind = kindIn(rules, list.kind, requested, fields);
  if (tagId !== null && tagListId !== listId) throw new ListsError("tag_not_found");
  const replayed = await replayedAdd(context, listId, id, itemListId);
  if (replayed) return { item: replayed, created: false };
  if (itemCount >= rules.limits.itemsPerList) throw new ListsError("item_limit_reached");
  const item = freshItem(context, { id, listId, kind, name }, fields, context.now());
  await store.insertItem(item, null);
  return { item, created: true };
}

export async function listWithRoomForItems(context: ListsContext, listId: string) {
  const list = await accessibleList(context, listId);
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
  const createdAt = context.now();
  const source = itemOf(record);
  const copy = {
    ...(source.kind === "kanban" ? source : { ...source, done: false }),
    id: input.id,
    addedBy: context.accountId,
    version: 1,
    createdAt,
    updatedAt: createdAt,
  };
  await context.store.insertItem(copy, next?.id ?? null);
  return copy;
}

function savedBefore(record: ItemRecord, { version, ...changes }: { version?: number }) {
  const saved = new Map(Object.entries(itemOf(record)));
  return (
    version === record.version - 1 &&
    Object.entries(changes).every(
      ([field, value]) => value === undefined || saved.get(field) === value,
    )
  );
}

export async function updateItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  changes: ItemChanges & { kind?: ItemKind; version?: number },
): Promise<Item> {
  const { rules } = context;
  const { list, record } = await accessibleItem(context, listId, itemId);
  const { kind, version, ...fieldChanges } = changes;
  const edits = rules.versionedItemFields.some(
    (field) => changes[field as keyof typeof changes] !== undefined,
  );
  if (edits && version === undefined) throw new ListsError("invalid_input");
  if (edits && version !== record.version) {
    if (savedBefore(record, changes)) return itemOf(record);
    throw new ListsError("item_changed");
  }
  await requireTag(context, listId, fieldChanges.tagId);
  const changingKind = kind !== undefined && kind !== record.kind;
  if (changingKind && list.kind !== "multi") throw new ListsError("item_kind_not_allowed");
  const base = changingKind ? convertedRecord(rules, record, kind) : record;
  const item = itemOf(base);
  refuseFieldsOutside(rules, item.kind, fieldChanges);
  const next = {
    ...withChanges(item, fieldChanges),
    version: edits ? record.version + 1 : record.version,
    updatedAt: context.now(),
  };
  await context.store.updateItem(recordOf(next, base));
  return next;
}

export async function moveItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  move: { before: string | null; stage?: Stage },
): Promise<ListDetail> {
  const { records, record } = await accessibleItem(context, listId, itemId);
  const item = itemOf(record);
  if (move.stage !== undefined && item.kind !== "kanban") throw new ListsError("invalid_input");
  if (move.before === itemId) throw new ListsError("invalid_input");
  if (move.before !== null && !records.some((entry) => entry.id === move.before)) {
    throw new ListsError("item_not_found");
  }
  const updatedAt = context.now();
  const next =
    item.kind === "kanban" && move.stage
      ? { ...item, stage: move.stage, updatedAt }
      : { ...item, updatedAt };
  await context.store.moveItem(next, move.before);
  return getList(context, listId);
}

export async function deleteItem(context: ListsContext, listId: string, itemId: string) {
  await accessibleItem(context, listId, itemId);
  await context.store.deleteItem(listId, itemId, context.now());
}

function recordIsDone(record: ItemRecord) {
  return record.kind === "kanban" ? record.stage === "done" : record.done === true;
}

function ticked(record: ItemRecord, done: boolean): ItemRecord {
  if (record.kind !== "kanban") return record.done === done ? record : { ...record, done };
  if (done) return record.stage === "done" ? record : { ...record, stage: "done" };
  return record.stage === "done" ? { ...record, stage: "todo" } : record;
}

function bulkChanges(
  records: ItemRecord[],
  change: Exclude<BulkItems, { action: "undoAdd" }>,
): { updated: ItemRecord[]; deleted: string[] } {
  const chosen = (record: ItemRecord) =>
    !("itemIds" in change) || change.itemIds === undefined || change.itemIds.includes(record.id);
  const idsOf = (gone: ItemRecord[]) => gone.map((record) => record.id);
  switch (change.action) {
    case "complete":
    case "reopen": {
      const updated = records.filter(chosen).flatMap((record) => {
        const next = ticked(record, change.action === "complete");
        return next === record ? [] : [next];
      });
      return { updated, deleted: [] };
    }
    case "tag": {
      const updated = records
        .filter((record) => chosen(record) && record.tagId !== change.tagId)
        .map((record) => ({ ...record, tagId: change.tagId, version: record.version + 1 }));
      return { updated, deleted: [] };
    }
    case "reverseSigns": {
      const updated = records.flatMap((record) =>
        record.kind === "calculator" && record.amount
          ? [{ ...record, amount: -record.amount, version: record.version + 1 }]
          : [],
      );
      return { updated, deleted: [] };
    }
    case "delete":
      return { updated: [], deleted: idsOf(records.filter(chosen)) };
    case "deleteCompleted":
      return { updated: [], deleted: idsOf(records.filter(recordIsDone)) };
  }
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
  } else {
    const { updated, deleted } = bulkChanges(records, change);
    await context.store.applyItemChanges(listId, {
      updated: updated.map((record) => ({ ...record, updatedAt })),
      deleted,
      updatedAt,
    });
  }
  return getList(context, listId);
}
