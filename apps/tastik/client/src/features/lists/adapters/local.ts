import {
  accountPreferencesSchema,
  createItemSchema,
  createListSchema,
  bulkItemsSchema,
  duplicateItemSchema,
  duplicateListSchema,
  listPreferencesSchema,
  newAccountPreferences,
  newListDefaults,
  newListPreferences,
  updateAccountPreferencesSchema,
  updateListPreferencesSchema,
  itemSchema,
  limits,
  listDetailSchema,
  listSchema,
  listsSchema,
  moveItemSchema,
  newItemDefaults,
  updateItemSchema,
  updateListSchema,
  type ApiErrorCode,
  type AccountPreferences,
  type CreateItem,
  type CreateList,
  type BulkItems,
  type DuplicateItem,
  type DuplicateList,
  type ListPreferences,
  type UpdateAccountPreferences,
  type UpdateListPreferences,
  type Item,
  type List,
  type ListDetail,
  type MoveItem,
  type UpdateItem,
  type UpdateList,
} from "@tastik/contracts";
import type { z } from "zod";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { localAccount, type LocalAccountOptions } from "../../account/adapters/local.ts";

export {
  localAuthenticatorCode,
  localPassword,
  type AccountEmailKind,
} from "../../account/adapters/local.ts";
import {
  localSubscription,
  type LocalSubscriptionOptions,
} from "../../subscription/adapters/local.ts";
import {
  bulkChanged,
  convertedRecord,
  counted,
  fieldsOutsideKind,
  isEdit,
  itemOf,
  moved,
  recordOf,
  withChanges,
  type ItemRecord,
} from "../items.ts";

export interface TastikClientSources {
  now(): string;
  newId(): string;
  limits?: { listsPerAccount: number; itemsPerList: number };
}

export interface ListSeed extends Omit<CreateList, "id"> {
  readonly items?: readonly Omit<CreateItem, "id">[];
}

export interface LocalTastikClientOptions
  extends Partial<TastikClientSources>, LocalAccountOptions, LocalSubscriptionOptions {
  readonly lists?: readonly ListSeed[];
}

type Operation = keyof TastikClient;
type StoredList = Omit<ListDetail, "itemCount" | "doneCount" | "items" | "preferences"> & {
  readonly records: readonly ItemRecord[];
  readonly preferences?: ListPreferences;
};

function fail(status: number, error: ApiErrorCode): never {
  throw new TastikApiError(status, { error });
}

function stopIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) throw signal.reason ?? new Error("The request was aborted.");
}

function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) fail(400, "invalid_input");
  return result.data;
}

function checked<Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) throw new TastikContractError(200, result.error);
  return result.data;
}

function localId() {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (Number(digit) ^ (Math.floor(Math.random() * 16) >> (Number(digit) / 4))).toString(16),
  );
}

export function createLocalTastikClient(options: LocalTastikClientOptions = {}) {
  const now = () => options.now?.() ?? new Date().toISOString();
  const newId = () => options.newId?.() ?? localId();
  const { listsPerAccount, itemsPerList } = options.limits ?? limits;
  let lists: StoredList[] = [];
  let preferences: AccountPreferences = newAccountPreferences;
  const nextCall = new Map<Operation, () => Promise<void>>();

  function setNext(operation: Operation, action: () => Promise<void>) {
    if (nextCall.has(operation)) throw new Error(`A ${operation} control is already queued.`);
    nextCall.set(operation, action);
  }

  async function runNext(operation: Operation) {
    const action = nextCall.get(operation);
    nextCall.delete(operation);
    await action?.();
  }

  const account = localAccount(options, runNext);
  const subscription = localSubscription(options, runNext, () => account.requireAccount());

  async function begin(operation: Operation) {
    await runNext(operation);
    account.requireAccount();
    subscription.requireSubscription();
  }

  function findList(listId: string) {
    return lists.find((list) => list.id === listId) ?? fail(404, "list_not_found");
  }

  function findItem(list: StoredList, itemId: string) {
    const record = list.records.find((entry) => entry.id === itemId);
    return record ? itemOf(record) : fail(404, "item_not_found");
  }

  function detail({ records, preferences: chosen, ...list }: StoredList): ListDetail {
    return counted({
      ...list,
      items: records.map(itemOf),
      preferences: chosen ?? newListPreferences,
      itemCount: 0,
      doneCount: 0,
    });
  }

  function summary(list: StoredList): List {
    const { items: _items, preferences: _preferences, ...rest } = detail(list);
    return rest;
  }

  function withItems(list: StoredList, items: readonly Item[], updatedAt: string): StoredList {
    const previous = new Map(list.records.map((record) => [record.id, record]));
    return {
      ...list,
      updatedAt,
      records: items.map((item) => recordOf(item, previous.get(item.id))),
    };
  }

  function replaceList(next: StoredList) {
    lists = lists.map((list) => (list.id === next.id ? next : list));
  }

  function createList(input: CreateList): List {
    const { id, name, kind, showTotal, ...settings } = parse(createListSchema, input);
    if (lists.length >= listsPerAccount) fail(409, "list_limit_reached");
    if (lists.some((list) => list.id === id)) fail(409, "id_taken");
    const createdAt = now();
    const list: StoredList = {
      id,
      name,
      kind,
      ...newListDefaults,
      ...settings,
      showTotal: showTotal ?? kind === "calculator",
      createdAt,
      updatedAt: createdAt,
      records: [],
    };
    lists = [list, ...lists];
    return checked(listSchema, summary(list));
  }

  function replayedAdd(list: StoredList, itemId: string) {
    const owner = lists.find((entry) => entry.records.some((record) => record.id === itemId));
    if (!owner) return undefined;
    if (owner.id !== list.id) fail(409, "id_taken");
    return findItem(list, itemId);
  }

  function createItem(listId: string, input: CreateItem): Item {
    const list = findList(listId);
    const { id, kind: requested, name, ...fields } = parse(createItemSchema, input);
    const kind = requested ?? (list.kind === "multi" ? "simple" : list.kind);
    if (list.kind !== "multi" && kind !== list.kind) fail(400, "item_kind_not_allowed");
    if (fieldsOutsideKind(kind, fields).length > 0) fail(400, "invalid_input");
    const replayed = replayedAdd(list, id);
    if (replayed) return checked(itemSchema, replayed);
    if (list.records.length >= itemsPerList) fail(409, "item_limit_reached");
    const createdAt = now();
    const base = {
      id,
      listId,
      name,
      notes: "",
      url: null,
      version: 1,
      createdAt,
      updatedAt: createdAt,
    };
    const item = withChanges({ ...base, kind, ...newItemDefaults[kind] } as Item, fields);
    const created = { ...item, version: 1 };
    replaceList({ ...list, updatedAt: createdAt, records: [...list.records, recordOf(created)] });
    return checked(itemSchema, created);
  }

  for (const seed of [...(options.lists ?? [])].reverse()) {
    const { items = [], ...input } = seed;
    const list = createList({ id: newId(), ...input });
    for (const item of items) createItem(list.id, { id: newId(), ...item });
  }

  return {
    newId,
    ...account.methods,
    ...subscription.methods,
    async deleteAccount() {
      await account.methods.deleteAccount();
      lists = [];
      preferences = newAccountPreferences;
    },
    lastEmail: account.lastEmail,
    openLink: account.openLink,
    subscribe: subscription.subscribe,
    holdNext(operation: Operation) {
      let resolve = () => {};
      const promise = new Promise<void>((done) => {
        resolve = done;
      });
      setNext(operation, () => promise);
      return resolve;
    },
    failNext(operation: Operation, error: Error) {
      setNext(operation, () => Promise.reject(error));
    },
    async listLists(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listLists");
      stopIfAborted(signal);
      const newest = [...lists].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return checked(listsSchema, newest.map(summary));
    },
    async getList(listId: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("getList");
      stopIfAborted(signal);
      return checked(listDetailSchema, detail(findList(listId)));
    },
    async createList(input: CreateList) {
      await begin("createList");
      return createList(input);
    },
    async updateList(listId: string, input: UpdateList) {
      await begin("updateList");
      const list = findList(listId);
      const changes = parse(updateListSchema, input);
      const updatedAt = now();
      const kind = changes.kind ?? list.kind;
      const records =
        kind === list.kind || kind === "multi"
          ? list.records
          : list.records.map((record) =>
              record.kind === kind ? record : { ...convertedRecord(record, kind), updatedAt },
            );
      const defined = Object.fromEntries(
        Object.entries(changes).filter(([, value]) => value !== undefined),
      );
      const next = { ...list, ...defined, kind, records, updatedAt };
      replaceList(next);
      return checked(listSchema, summary(next));
    },
    async duplicateList(listId: string, input: DuplicateList) {
      await begin("duplicateList");
      const source = findList(listId);
      const { id, name } = parse(duplicateListSchema, input);
      if (lists.length >= listsPerAccount) fail(409, "list_limit_reached");
      if (lists.some((list) => list.id === id)) fail(409, "id_taken");
      const createdAt = now();
      const copy: StoredList = {
        ...source,
        id,
        name,
        createdAt,
        updatedAt: createdAt,
        records: source.records.map((record) => ({ ...record, id: newId(), listId: id })),
      };
      lists = [copy, ...lists];
      return checked(listSchema, summary(copy));
    },
    async updateListPreferences(listId: string, input: UpdateListPreferences) {
      await begin("updateListPreferences");
      const list = findList(listId);
      const changes = parse(updateListPreferencesSchema, input);
      const next = { ...(list.preferences ?? newListPreferences), ...changes };
      replaceList({ ...list, preferences: next });
      return checked(listPreferencesSchema, next);
    },
    async preferences(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("preferences");
      return checked(accountPreferencesSchema, preferences);
    },
    async updatePreferences(input: UpdateAccountPreferences) {
      await begin("updatePreferences");
      preferences = { ...preferences, ...parse(updateAccountPreferencesSchema, input) };
      return checked(accountPreferencesSchema, preferences);
    },
    async deleteList(listId: string) {
      await begin("deleteList");
      findList(listId);
      lists = lists.filter((list) => list.id !== listId);
    },
    async createItem(listId: string, input: CreateItem) {
      await begin("createItem");
      return createItem(listId, input);
    },
    async updateItem(listId: string, itemId: string, input: UpdateItem) {
      await begin("updateItem");
      const list = findList(listId);
      const record = list.records.find((entry) => entry.id === itemId);
      if (!record) fail(404, "item_not_found");
      const changes = parse(updateItemSchema, input);
      const edits = isEdit(changes);
      if (edits && changes.version === undefined) fail(400, "invalid_input");
      if (edits && changes.version !== record.version) fail(409, "item_changed");
      const changingKind = changes.kind !== undefined && changes.kind !== record.kind;
      if (changingKind && list.kind !== "multi") fail(400, "item_kind_not_allowed");
      const base = changingKind ? convertedRecord(record, changes.kind!) : record;
      const item = itemOf(base);
      if (fieldsOutsideKind(item.kind, changes).length > 0) fail(400, "invalid_input");
      const updatedAt = now();
      const converted = { ...withChanges(item, changes), updatedAt };
      replaceList({
        ...list,
        updatedAt,
        records: list.records.map((entry) =>
          entry.id === itemId ? recordOf(converted, base) : entry,
        ),
      });
      return checked(itemSchema, converted);
    },
    async moveItem(listId: string, itemId: string, input: MoveItem) {
      await begin("moveItem");
      const list = findList(listId);
      const item = findItem(list, itemId);
      const move = parse(moveItemSchema, input);
      if (move.stage !== undefined && item.kind !== "kanban") fail(400, "invalid_input");
      if (move.before === itemId) fail(400, "invalid_input");
      if (move.before !== null) findItem(list, move.before);
      const updatedAt = now();
      const items = moved(detail(list).items, itemId, move).map((entry) =>
        entry.id === itemId ? { ...entry, updatedAt } : entry,
      );
      const next = withItems(list, items, updatedAt);
      replaceList(next);
      return checked(listDetailSchema, detail(next));
    },
    async duplicateItem(listId: string, itemId: string, input: DuplicateItem) {
      await begin("duplicateItem");
      const list = findList(listId);
      const index = list.records.findIndex((record) => record.id === itemId);
      const record = list.records[index];
      if (!record) fail(404, "item_not_found");
      const { id } = parse(duplicateItemSchema, input);
      const replayed = replayedAdd(list, id);
      if (replayed) return checked(itemSchema, replayed);
      if (list.records.length >= itemsPerList) fail(409, "item_limit_reached");
      const createdAt = now();
      const source = itemOf(record);
      const copy = {
        ...(source.kind === "kanban" ? source : { ...source, done: false }),
        id,
        version: 1,
        createdAt,
        updatedAt: createdAt,
      };
      const records = [...list.records];
      records.splice(index + 1, 0, recordOf(copy));
      replaceList({ ...list, updatedAt: createdAt, records });
      return checked(itemSchema, copy);
    },
    async bulkItems(listId: string, input: BulkItems) {
      await begin("bulkItems");
      const list = findList(listId);
      const change = parse(bulkItemsSchema, input);
      const updatedAt = now();
      const next = withItems(list, bulkChanged(detail(list).items, change, updatedAt), updatedAt);
      replaceList(next);
      return checked(listDetailSchema, detail(next));
    },
    async deleteItem(listId: string, itemId: string) {
      await begin("deleteItem");
      const list = findList(listId);
      findItem(list, itemId);
      replaceList({
        ...list,
        updatedAt: now(),
        records: list.records.filter((record) => record.id !== itemId),
      });
    },
  } satisfies TastikClient & {
    holdNext(operation: Operation): () => void;
    failNext(operation: Operation, error: Error): void;
    lastEmail: typeof account.lastEmail;
    openLink: (link: string) => Promise<void>;
    subscribe(): void;
  };
}

export type LocalTastikClient = ReturnType<typeof createLocalTastikClient>;
