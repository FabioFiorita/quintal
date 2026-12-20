import {
  bulkItemsSchema,
  createItemSchema,
  duplicateItemSchema,
  itemSchema,
  listDetailSchema,
  moveItemSchema,
  updateItemSchema,
  v4FreeLimits,
  type BulkItems,
  type CreateItem,
  type Item,
  type List,
  type NewItem,
  type UpdateItem,
} from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import {
  bulkChanged,
  convertedRecord,
  duplicatedItem,
  fieldsOutsideKind,
  isEdit,
  itemOf,
  moved,
  newItem,
  recordOf,
  withChanges,
} from "../items.ts";
import { checked, fail, parse } from "./local-answers.ts";
import type { LocalSession } from "./local-session.ts";
import {
  detailOf,
  findList,
  findRecord,
  replaceList,
  requireTag,
  v4ItemCount,
  v4Selection,
  type LocalTastikWorld,
  type Person,
  type StoredList,
} from "./local-world.ts";

export function kindIn(
  listKind: List["kind"],
  requested: Item["kind"] | undefined,
  fields: UpdateItem,
) {
  const kind = requested ?? (listKind === "multi" ? "simple" : listKind);
  if (listKind !== "multi" && kind !== listKind) fail(400, "item_kind_not_allowed");
  if (fieldsOutsideKind(kind, fields).length > 0) fail(400, "invalid_input");
  return kind;
}

function replayedAdd(world: LocalTastikWorld, list: StoredList, itemId: string) {
  const holder = world.lists.find((entry) => entry.records.some((record) => record.id === itemId));
  if (!holder) return undefined;
  if (holder.id !== list.id) fail(409, "id_taken");
  return itemOf(findRecord(list, itemId));
}

function requireItemRoom(
  { world, subscription, limits }: LocalSession,
  me: Person,
  list: StoredList,
) {
  if (list.owner === me.id && !subscription.active()) {
    const active = v4Selection(world, me.id);
    if (active && v4ItemCount(world, active.listIds) >= v4FreeLimits.items) {
      fail(402, "subscription_required");
    }
  }
  if (list.records.length >= limits.itemsPerList) fail(409, "item_limit_reached");
}

export function addItem(
  session: LocalSession,
  me: Person,
  listId: string,
  input: CreateItem,
  onInsert?: () => void,
): Item {
  const { world, now } = session;
  const list = findList(world, me, listId);
  const { id, kind: requested, name, ...fields } = parse(createItemSchema, input);
  const kind = kindIn(list.kind, requested, fields);
  requireTag(list, fields.tagId);
  const replayed = replayedAdd(world, list, id);
  if (replayed) return checked(itemSchema, replayed);
  requireItemRoom(session, me, list);
  const createdAt = now();
  const created = newItem(list, { id, kind, name, ...fields }, createdAt, me.id);
  replaceList(world, {
    ...list,
    updatedAt: createdAt,
    records: [...list.records, recordOf(created)],
  });
  onInsert?.();
  return checked(itemSchema, created);
}

export function addItems(
  { world, limits, now, newId }: LocalSession,
  me: Person,
  list: StoredList,
  items: readonly NewItem[],
) {
  if (list.records.length + items.length > limits.itemsPerList) fail(409, "item_limit_reached");
  const createdAt = now();
  const created = items.map((item) => newItem(list, { id: newId(), ...item }, createdAt, me.id));
  const next = {
    ...list,
    updatedAt: createdAt,
    records: [...list.records, ...created.map((item) => recordOf(item))],
  };
  replaceList(world, next);
  return { next, created };
}

function withItems(list: StoredList, items: readonly Item[], updatedAt: string): StoredList {
  const previous = new Map(list.records.map((record) => [record.id, record]));
  return {
    ...list,
    updatedAt,
    records: items.map((item) => recordOf(item, previous.get(item.id))),
  };
}

function additionUnchanged(
  list: StoredList,
  expected: Extract<BulkItems, { action: "undoAdd" }>["expected"],
) {
  const ids = new Set(expected.map((item) => item.id));
  return (
    ids.size === expected.length &&
    !list.attachments.some((attachment) => ids.has(attachment.itemId)) &&
    expected.every(({ id, version, updatedAt, state, count }) => {
      const record = list.records.find((entry) => entry.id === id);
      if (record?.version !== version || record.updatedAt !== updatedAt) return false;
      const item = itemOf(record);
      return (
        (item.kind === "stepper" ? item.count : null) === count &&
        (item.kind === "kanban" ? item.stage : item.done) === state
      );
    })
  );
}

function editedRecord(list: StoredList, itemId: string, input: UpdateItem) {
  const record = findRecord(list, itemId);
  const changes = parse(updateItemSchema, input);
  const edits = isEdit(changes);
  if (edits && changes.version === undefined) fail(400, "invalid_input");
  if (edits && changes.version !== record.version) fail(409, "item_changed");
  requireTag(list, changes.tagId);
  const kind = changes.kind ?? record.kind;
  if (kind !== record.kind && list.kind !== "multi") fail(400, "item_kind_not_allowed");
  if (fieldsOutsideKind(kind, changes).length > 0) fail(400, "invalid_input");
  const base = convertedRecord(record, kind);
  return { base, item: withChanges(itemOf(base), changes) };
}

export function localItems(
  session: LocalSession,
): Pick<
  TastikClient,
  "createItem" | "updateItem" | "moveItem" | "duplicateItem" | "bulkItems" | "deleteItem"
> {
  const { world, changeList, now } = session;
  return {
    createItem: (listId, input, onInsert) =>
      changeList("createItem", listId, "edit", (me) =>
        addItem(session, me, listId, input, onInsert),
      ),
    updateItem: (listId, itemId, input) =>
      changeList("updateItem", listId, "edit", (_me, list) => {
        const { base, item } = editedRecord(list, itemId, input);
        const updatedAt = now();
        const updated = { ...item, updatedAt };
        replaceList(world, {
          ...list,
          updatedAt,
          records: list.records.map((entry) =>
            entry.id === itemId ? recordOf(updated, base) : entry,
          ),
        });
        return checked(itemSchema, updated);
      }),
    moveItem: (listId, itemId, input) =>
      changeList("moveItem", listId, "edit", (me, list) => {
        const { kind } = findRecord(list, itemId);
        const move = parse(moveItemSchema, input);
        if (move.stage !== undefined && kind !== "kanban") fail(400, "invalid_input");
        if (move.before === itemId) fail(400, "invalid_input");
        if (move.before !== null) findRecord(list, move.before);
        const updatedAt = now();
        const items = moved(list.records.map(itemOf), itemId, move).map((entry) =>
          entry.id === itemId ? { ...entry, updatedAt } : entry,
        );
        const next = withItems(list, items, updatedAt);
        replaceList(world, next);
        return checked(listDetailSchema, detailOf(world, me, next));
      }),
    duplicateItem: (listId, itemId, input) =>
      changeList("duplicateItem", listId, "edit", (me, list) => {
        const record = findRecord(list, itemId);
        const { id } = parse(duplicateItemSchema, input);
        const replayed = replayedAdd(world, list, id);
        if (replayed) return checked(itemSchema, replayed);
        requireItemRoom(session, me, list);
        const createdAt = now();
        const copy = duplicatedItem(itemOf(record), id, createdAt, me.id);
        const records = [...list.records];
        records.splice(records.indexOf(record) + 1, 0, recordOf(copy));
        replaceList(world, { ...list, updatedAt: createdAt, records });
        return checked(itemSchema, copy);
      }),
    bulkItems: (listId, input) => {
      const reducing = input.action === "delete" || input.action === "deleteCompleted";
      return changeList("bulkItems", listId, reducing ? "reduce" : "edit", (me, list) => {
        const change = parse(bulkItemsSchema, input);
        if (change.action === "undoAdd" && !additionUnchanged(list, change.expected)) {
          fail(409, "item_changed");
        }
        if (change.action === "tag") requireTag(list, change.tagId);
        const updatedAt = now();
        const items = bulkChanged(list.records.map(itemOf), change, updatedAt);
        const next = withItems(list, items, updatedAt);
        replaceList(world, next);
        return checked(listDetailSchema, detailOf(world, me, next));
      });
    },
    deleteItem: (listId, itemId) =>
      changeList("deleteItem", listId, "reduce", (_me, list) => {
        findRecord(list, itemId);
        replaceList(world, {
          ...list,
          updatedAt: now(),
          records: list.records.filter((record) => record.id !== itemId),
        });
      }),
  };
}
