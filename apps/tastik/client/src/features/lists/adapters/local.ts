import {
  createItemSchema,
  createListSchema,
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
  type CreateItem,
  type CreateList,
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
import { counted, fieldsOutsideKind, moved, withChanges } from "../items.ts";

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
type StoredList = Omit<ListDetail, "itemCount" | "doneCount">;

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
    return list.items.find((item) => item.id === itemId) ?? fail(404, "item_not_found");
  }

  function summary({ items, ...list }: StoredList): List {
    const { itemCount, doneCount } = counted({ ...list, items, itemCount: 0, doneCount: 0 });
    return { ...list, itemCount, doneCount };
  }

  function detail(list: StoredList): ListDetail {
    return counted({ ...list, itemCount: 0, doneCount: 0 });
  }

  function replaceList(next: StoredList) {
    lists = lists.map((list) => (list.id === next.id ? next : list));
  }

  function createList(input: CreateList): List {
    const { id, name, kind, showTotal } = parse(createListSchema, input);
    if (lists.length >= listsPerAccount) fail(409, "list_limit_reached");
    if (lists.some((list) => list.id === id)) fail(409, "id_taken");
    const createdAt = now();
    const list: StoredList = {
      id,
      name,
      kind,
      showTotal: showTotal ?? kind === "calculator",
      createdAt,
      updatedAt: createdAt,
      items: [],
    };
    lists = [list, ...lists];
    return checked(listSchema, summary(list));
  }

  function createItem(listId: string, input: CreateItem): Item {
    const list = findList(listId);
    const { id, kind: requested, name, ...fields } = parse(createItemSchema, input);
    const kind = requested ?? (list.kind === "multi" ? "simple" : list.kind);
    if (list.kind !== "multi" && kind !== list.kind) fail(400, "item_kind_not_allowed");
    if (fieldsOutsideKind(kind, fields).length > 0) fail(400, "invalid_input");
    if (list.items.length >= itemsPerList) fail(409, "item_limit_reached");
    if (lists.some((entry) => entry.items.some((item) => item.id === id))) fail(409, "id_taken");
    const createdAt = now();
    const base = { id, listId, name, createdAt, updatedAt: createdAt };
    const item = withChanges({ ...base, kind, ...newItemDefaults[kind] } as Item, fields);
    replaceList({ ...list, updatedAt: createdAt, items: [...list.items, item] });
    return checked(itemSchema, item);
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
      const next = {
        ...list,
        name: changes.name ?? list.name,
        showTotal: changes.showTotal ?? list.showTotal,
        updatedAt: now(),
      };
      replaceList(next);
      return checked(listSchema, summary(next));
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
      const item = findItem(list, itemId);
      const changes = parse(updateItemSchema, input);
      if (fieldsOutsideKind(item.kind, changes).length > 0) fail(400, "invalid_input");
      const updatedAt = now();
      const next = { ...withChanges(item, changes), updatedAt };
      replaceList({
        ...list,
        updatedAt,
        items: list.items.map((entry) => (entry.id === itemId ? next : entry)),
      });
      return checked(itemSchema, next);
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
      const items = moved(list.items, itemId, move).map((entry) =>
        entry.id === itemId ? { ...entry, updatedAt } : entry,
      );
      const next = { ...list, updatedAt, items };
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
        items: list.items.filter((item) => item.id !== itemId),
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
