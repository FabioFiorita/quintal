export type ItemKind = "simple" | "stepper" | "calculator" | "kanban";
export type ListKind = ItemKind | "multi";
export type Stage = "todo" | "doing" | "done";

export interface List {
  id: string;
  name: string;
  kind: ListKind;
  showTotal: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ListSummary extends List {
  itemCount: number;
  doneCount: number;
}

interface ItemBase {
  id: string;
  listId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export type Item =
  | (ItemBase & { kind: "simple"; done: boolean })
  | (ItemBase & { kind: "stepper"; done: boolean; count: number; step: number })
  | (ItemBase & { kind: "calculator"; done: boolean; amount: number })
  | (ItemBase & { kind: "kanban"; stage: Stage });

export interface ListDetail extends ListSummary {
  items: Item[];
}

export interface ItemChanges {
  name?: string;
  done?: boolean;
  count?: number;
  step?: number;
  amount?: number;
  stage?: Stage;
}

export type ListsErrorCode =
  | "not_signed_in"
  | "invalid_input"
  | "list_not_found"
  | "item_not_found"
  | "item_kind_not_allowed"
  | "list_limit_reached"
  | "item_limit_reached"
  | "too_many_changes"
  | "id_taken";

export class ListsError extends Error {
  readonly code: ListsErrorCode;

  constructor(code: ListsErrorCode) {
    super(code);
    this.name = "ListsError";
    this.code = code;
  }
}

export interface ListRules {
  limits: { listsPerAccount: number; itemsPerList: number };
  itemFields: Record<ItemKind, readonly string[]>;
  newItemDefaults: {
    simple: { done: boolean };
    stepper: { done: boolean; count: number; step: number };
    calculator: { done: boolean; amount: number };
    kanban: { stage: Stage };
  };
}

export interface ListStore {
  lists(ownerId: string): Promise<ListSummary[]>;
  list(ownerId: string, listId: string): Promise<List | undefined>;
  items(listId: string): Promise<Item[]>;
  countLists(ownerId: string): Promise<number>;
  countItems(listId: string): Promise<number>;
  insertList(ownerId: string, list: List): Promise<void>;
  updateList(list: List): Promise<void>;
  deleteList(listId: string): Promise<void>;
  deleteOwnedBy(ownerId: string): Promise<void>;
  insertItem(item: Item): Promise<void>;
  listIdTaken(listId: string): Promise<boolean>;
  itemIdTaken(itemId: string): Promise<boolean>;
  updateItem(item: Item): Promise<void>;
  moveItem(item: Item, before: string | null): Promise<void>;
  deleteItem(listId: string, itemId: string, updatedAt: string): Promise<void>;
}

export interface ListsContext {
  store: ListStore;
  rules: ListRules;
  ownerId: string;
  now(): string;
}

function isDone(item: Item) {
  return item.kind === "kanban" ? item.stage === "done" : item.done;
}

function withChanges(item: Item, changes: ItemChanges): Item {
  const name = changes.name ?? item.name;
  switch (item.kind) {
    case "simple":
      return { ...item, name, done: changes.done ?? item.done };
    case "stepper":
      return {
        ...item,
        name,
        done: changes.done ?? item.done,
        count: changes.count ?? item.count,
        step: changes.step ?? item.step,
      };
    case "calculator":
      return {
        ...item,
        name,
        done: changes.done ?? item.done,
        amount: changes.amount ?? item.amount,
      };
    case "kanban":
      return { ...item, name, stage: changes.stage ?? item.stage };
  }
}

function refuseFieldsOutside(rules: ListRules, kind: ItemKind, changes: ItemChanges) {
  const allowed = rules.itemFields[kind];
  const outside = (["done", "count", "step", "amount", "stage"] as const).some(
    (field) => changes[field] !== undefined && !allowed.includes(field),
  );
  if (outside) throw new ListsError("invalid_input");
}

async function ownedList({ store, ownerId }: ListsContext, listId: string) {
  const list = await store.list(ownerId, listId);
  if (!list) throw new ListsError("list_not_found");
  return list;
}

async function ownedItem(context: ListsContext, listId: string, itemId: string) {
  await ownedList(context, listId);
  const item = (await context.store.items(listId)).find((entry) => entry.id === itemId);
  if (!item) throw new ListsError("item_not_found");
  return item;
}

export function listLists({ store, ownerId }: ListsContext) {
  return store.lists(ownerId);
}

export async function getList(context: ListsContext, listId: string): Promise<ListDetail> {
  const list = await ownedList(context, listId);
  const items = await context.store.items(listId);
  return { ...list, itemCount: items.length, doneCount: items.filter(isDone).length, items };
}

export async function createList(
  context: ListsContext,
  input: { id: string; name: string; kind: ListKind; showTotal?: boolean },
): Promise<ListSummary> {
  const { store, rules, ownerId } = context;
  if (await store.listIdTaken(input.id)) throw new ListsError("id_taken");
  if ((await store.countLists(ownerId)) >= rules.limits.listsPerAccount) {
    throw new ListsError("list_limit_reached");
  }
  const createdAt = context.now();
  const list: List = {
    id: input.id,
    name: input.name,
    kind: input.kind,
    showTotal: input.showTotal ?? input.kind === "calculator",
    createdAt,
    updatedAt: createdAt,
  };
  await store.insertList(ownerId, list);
  return { ...list, itemCount: 0, doneCount: 0 };
}

export async function updateList(
  context: ListsContext,
  listId: string,
  changes: { name?: string; showTotal?: boolean },
): Promise<ListSummary> {
  const list = await ownedList(context, listId);
  const next = {
    ...list,
    name: changes.name ?? list.name,
    showTotal: changes.showTotal ?? list.showTotal,
    updatedAt: context.now(),
  };
  await context.store.updateList(next);
  const { items: _items, ...summary } = await getList(context, listId);
  return summary;
}

export async function deleteList(context: ListsContext, listId: string) {
  await ownedList(context, listId);
  await context.store.deleteList(listId);
}

export async function createItem(
  context: ListsContext,
  listId: string,
  input: ItemChanges & { id: string; name: string; kind?: ItemKind },
): Promise<Item> {
  const { store, rules } = context;
  const list = await ownedList(context, listId);
  const { id, kind: requested, name, ...fields } = input;
  const kind = requested ?? (list.kind === "multi" ? "simple" : list.kind);
  if (list.kind !== "multi" && kind !== list.kind) throw new ListsError("item_kind_not_allowed");
  refuseFieldsOutside(rules, kind, fields);
  if ((await store.countItems(listId)) >= rules.limits.itemsPerList) {
    throw new ListsError("item_limit_reached");
  }
  if (await store.itemIdTaken(id)) throw new ListsError("id_taken");
  const createdAt = context.now();
  const base = { id, listId, name, createdAt, updatedAt: createdAt };
  const item = withChanges({ ...base, kind, ...rules.newItemDefaults[kind] } as Item, fields);
  await store.insertItem(item);
  return item;
}

export async function updateItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  changes: ItemChanges,
): Promise<Item> {
  const item = await ownedItem(context, listId, itemId);
  refuseFieldsOutside(context.rules, item.kind, changes);
  const next = { ...withChanges(item, changes), updatedAt: context.now() };
  await context.store.updateItem(next);
  return next;
}

export async function moveItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  move: { before: string | null; stage?: Stage },
): Promise<ListDetail> {
  const item = await ownedItem(context, listId, itemId);
  if (move.stage !== undefined && item.kind !== "kanban") throw new ListsError("invalid_input");
  if (move.before === itemId) throw new ListsError("invalid_input");
  if (move.before !== null) await ownedItem(context, listId, move.before);
  const updatedAt = context.now();
  const next =
    item.kind === "kanban" && move.stage
      ? { ...item, stage: move.stage, updatedAt }
      : { ...item, updatedAt };
  await context.store.moveItem(next, move.before);
  return getList(context, listId);
}

export async function deleteItem(context: ListsContext, listId: string, itemId: string) {
  await ownedItem(context, listId, itemId);
  await context.store.deleteItem(listId, itemId, context.now());
}
