import {
  attachmentNameSchema,
  attachmentSchema,
  attachmentTypeSchema,
  type Attachment,
  accountPreferencesSchema,
  createItemSchema,
  createListSchema,
  bulkItemsSchema,
  searchQuerySchema,
  searchResultsSchema,
  type SearchResult,
  createTagSchema,
  renameTagSchema,
  tagSchema,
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
  updateItemSchema,
  updateListSchema,
  type ApiErrorCode,
  type AccountPreferences,
  type CreateItem,
  type CreateList,
  type BulkItems,
  type CreateTag,
  type RenameTag,
  type Tag,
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
import type { NewAttachment, TastikClient } from "../../../client.ts";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import { tastikAccount } from "../../account/setup.ts";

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
  newItem,
  recordOf,
  withChanges,
  type ItemRecord,
} from "../items.ts";

export interface TastikClientSources {
  now(): string;
  newId(): string;
  limits?: {
    listsPerAccount: number;
    itemsPerList: number;
    tagsPerList: number;
    searchResults: number;
    attachmentBytes?: number;
    storageBytes?: number;
  };
}

export interface ListSeed extends Omit<CreateList, "id"> {
  readonly items?: readonly Omit<CreateItem, "id">[];
}

export interface LocalTastikClientOptions
  extends Partial<TastikClientSources>, LocalAccountOptions, LocalSubscriptionOptions {
  readonly lists?: readonly ListSeed[];
}

type Operation = keyof TastikClient;
type StoredList = Omit<
  ListDetail,
  "itemCount" | "doneCount" | "items" | "tags" | "attachments" | "preferences"
> & {
  readonly records: readonly ItemRecord[];
  readonly tags: readonly Tag[];
  readonly attachments: readonly StoredAttachment[];
  readonly preferences?: ListPreferences;
};

type StoredAttachment = Attachment & { readonly fileKey: string };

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
  const tagsPerList = options.limits?.tagsPerList ?? limits.tagsPerList;
  const searchResults = options.limits?.searchResults ?? limits.searchResults;
  const attachmentBytes = options.limits?.attachmentBytes ?? limits.attachmentBytes;
  const storageBytes = options.limits?.storageBytes ?? limits.storageBytes;
  const files = new Map<string, Blob>();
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

  const account = localAccount(
    options,
    { ...tastikAccount, origin: "http://tastik.local" },
    runNext,
  );
  const subscription = localSubscription(options, runNext, () => account.requireAccount());

  async function currentAccount() {
    const session = await account.methods.session();
    return { addedBy: session?.account.id ?? fail(401, "not_signed_in") };
  }

  async function begin(operation: Operation) {
    await runNext(operation);
    account.requireAccount();
  }

  async function beginListChange(operation: Operation) {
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

  function liveAttachments(list: StoredList) {
    return list.attachments.filter(({ itemId }) =>
      list.records.some((record) => record.id === itemId),
    );
  }

  function storageUsed() {
    return lists.flatMap(liveAttachments).reduce((total, { size }) => total + size, 0);
  }

  function ensureRoom(bytes: number) {
    if (bytes > 0 && storageUsed() + bytes > storageBytes) fail(409, "storage_limit_exceeded");
  }

  function attachmentOf({ fileKey: _fileKey, ...attachment }: StoredAttachment): Attachment {
    return attachment;
  }

  function findAttachment(list: StoredList, itemId: string, attachmentId: string) {
    findItem(list, itemId);
    return (
      liveAttachments(list).find(
        (attachment) => attachment.id === attachmentId && attachment.itemId === itemId,
      ) ?? fail(404, "attachment_not_found")
    );
  }

  function detail({ records, tags, preferences: chosen, ...list }: StoredList): ListDetail {
    return counted({
      ...list,
      attachments: liveAttachments({ ...list, records, tags, attachments: list.attachments }).map(
        attachmentOf,
      ),
      items: records.map(itemOf),
      tags: [...tags].sort((a, b) =>
        a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase()),
      ),
      preferences: chosen ?? newListPreferences,
      itemCount: 0,
      doneCount: 0,
    });
  }

  function summary(list: StoredList): List {
    const {
      items: _items,
      tags: _tags,
      attachments: _attachments,
      preferences: _preferences,
      ...rest
    } = detail(list);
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
      tags: [],
      attachments: [],
    };
    lists = [list, ...lists];
    return checked(listSchema, summary(list));
  }

  function requireTag(list: StoredList, tagId: string | null | undefined) {
    if (tagId === undefined || tagId === null) return;
    if (!list.tags.some((tag) => tag.id === tagId)) fail(404, "tag_not_found");
  }

  function sameName(a: string, b: string) {
    return a.toLocaleLowerCase() === b.toLocaleLowerCase();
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
    requireTag(list, fields.tagId);
    const replayed = replayedAdd(list, id);
    if (replayed) return checked(itemSchema, replayed);
    if (list.records.length >= itemsPerList) fail(409, "item_limit_reached");
    const createdAt = now();
    const created = newItem(list, { id, kind, name, ...fields }, createdAt);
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
      files.clear();
      preferences = newAccountPreferences;
    },
    lastEmail: account.lastEmail,
    openLink: account.openLink,
    subscribe: subscription.subscribe,
    lapse: subscription.lapse,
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
      await beginListChange("createList");
      return createList(input);
    },
    async updateList(listId: string, input: UpdateList) {
      await beginListChange("updateList");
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
      await beginListChange("duplicateList");
      const { addedBy } = await currentAccount();
      const source = findList(listId);
      const { id, name } = parse(duplicateListSchema, input);
      if (lists.length >= listsPerAccount) fail(409, "list_limit_reached");
      if (lists.some((list) => list.id === id)) fail(409, "id_taken");
      const createdAt = now();
      const tagIds = new Map(source.tags.map((tag) => [tag.id, newId()]));
      const itemIds = new Map(source.records.map((record) => [record.id, newId()]));
      const copiedFiles = liveAttachments(source);
      ensureRoom(copiedFiles.reduce((total, { size }) => total + size, 0));
      const copy: StoredList = {
        ...source,
        id,
        name,
        createdAt,
        updatedAt: createdAt,
        tags: source.tags.map((tag) => ({ ...tag, id: tagIds.get(tag.id)! })),
        records: source.records.map((record) => ({
          ...record,
          id: itemIds.get(record.id)!,
          listId: id,
          tagId: record.tagId === null ? null : (tagIds.get(record.tagId) ?? null),
        })),
        attachments: copiedFiles.map((attachment) => ({
          ...attachment,
          id: newId(),
          itemId: itemIds.get(attachment.itemId)!,
          addedBy,
          createdAt,
        })),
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
      await beginListChange("deleteList");
      findList(listId);
      lists = lists.filter((list) => list.id !== listId);
    },
    async createItem(listId: string, input: CreateItem) {
      await beginListChange("createItem");
      return createItem(listId, input);
    },
    async updateItem(listId: string, itemId: string, input: UpdateItem) {
      await beginListChange("updateItem");
      const list = findList(listId);
      const record = list.records.find((entry) => entry.id === itemId);
      if (!record) fail(404, "item_not_found");
      const changes = parse(updateItemSchema, input);
      const edits = isEdit(changes);
      if (edits && changes.version === undefined) fail(400, "invalid_input");
      if (edits && changes.version !== record.version) fail(409, "item_changed");
      requireTag(list, changes.tagId);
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
      await beginListChange("moveItem");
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
      await beginListChange("duplicateItem");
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
      await beginListChange("bulkItems");
      const list = findList(listId);
      const change = parse(bulkItemsSchema, input);
      if (change.action === "tag") requireTag(list, change.tagId);
      const updatedAt = now();
      const next = withItems(list, bulkChanged(detail(list).items, change, updatedAt), updatedAt);
      replaceList(next);
      return checked(listDetailSchema, detail(next));
    },
    async createTag(listId: string, input: CreateTag) {
      await beginListChange("createTag");
      const list = findList(listId);
      const { id, name } = parse(createTagSchema, input);
      const replayed = list.tags.find((tag) => tag.id === id);
      if (replayed) return checked(tagSchema, replayed);
      if (lists.some((entry) => entry.tags.some((tag) => tag.id === id))) fail(409, "id_taken");
      if (list.tags.some((tag) => sameName(tag.name, name))) fail(409, "tag_name_taken");
      if (list.tags.length >= tagsPerList) fail(409, "tag_limit_reached");
      const tag = { id, name };
      replaceList({ ...list, updatedAt: now(), tags: [...list.tags, tag] });
      return checked(tagSchema, tag);
    },
    async renameTag(listId: string, tagId: string, input: RenameTag) {
      await beginListChange("renameTag");
      const list = findList(listId);
      const { name } = parse(renameTagSchema, input);
      requireTag(list, tagId);
      if (list.tags.some((tag) => tag.id !== tagId && sameName(tag.name, name))) {
        fail(409, "tag_name_taken");
      }
      const tag = { id: tagId, name };
      replaceList({
        ...list,
        updatedAt: now(),
        tags: list.tags.map((entry) => (entry.id === tagId ? tag : entry)),
      });
      return checked(tagSchema, tag);
    },
    async deleteTag(listId: string, tagId: string) {
      await beginListChange("deleteTag");
      const list = findList(listId);
      requireTag(list, tagId);
      const updatedAt = now();
      replaceList({
        ...list,
        updatedAt,
        tags: list.tags.filter((tag) => tag.id !== tagId),
        records: list.records.map((record) =>
          record.tagId === tagId ? { ...record, tagId: null, updatedAt } : record,
        ),
      });
    },
    async search(text: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("search");
      const { q } = parse(searchQuerySchema, { q: text });
      const needle = q.toLocaleLowerCase();
      const has = (value: string) => value.toLocaleLowerCase().includes(needle);
      const reference = ({ id, name, kind, icon, color }: StoredList) => ({
        id,
        name,
        kind,
        icon,
        color,
      });
      const byName = (a: { name: string }, b: { name: string }) =>
        a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase());
      const all: SearchResult[] = [
        ...[...lists]
          .filter((list) => has(list.name))
          .sort(byName)
          .map((list) => ({ match: "list" as const, list: reference(list) })),
        ...lists
          .flatMap((list) => list.tags.filter((tag) => has(tag.name)).map((tag) => ({ list, tag })))
          .sort((a, b) => byName(a.tag, b.tag))
          .map(({ list, tag }) => ({ match: "tag" as const, list: reference(list), tag })),
        ...lists
          .flatMap((list) =>
            list.records
              .filter((record) => has(record.name) || has(record.notes))
              .map((record) => ({ list, item: itemOf(record) })),
          )
          .sort((a, b) => b.item.updatedAt.localeCompare(a.item.updatedAt))
          .map(({ list, item }) => ({ match: "item" as const, list: reference(list), item })),
      ];
      return checked(searchResultsSchema, {
        results: all.slice(0, searchResults),
        more: all.length > searchResults,
      });
    },
    async deleteItem(listId: string, itemId: string) {
      await beginListChange("deleteItem");
      const list = findList(listId);
      findItem(list, itemId);
      replaceList({
        ...list,
        updatedAt: now(),
        records: list.records.filter((record) => record.id !== itemId),
      });
    },
    async addAttachment(listId: string, itemId: string, input: NewAttachment) {
      await beginListChange("addAttachment");
      const { addedBy } = await currentAccount();
      const name = parse(attachmentNameSchema, input.name);
      const type = attachmentTypeSchema.parse(input.file.type);
      if (input.file.size > attachmentBytes) fail(413, "file_too_large");
      const list = findList(listId);
      findItem(list, itemId);
      const existing = lists
        .flatMap((entry) => entry.attachments)
        .find((attachment) => attachment.id === input.id);
      if (existing) {
        if (existing.itemId !== itemId) fail(409, "id_taken");
        return checked(attachmentSchema, attachmentOf(existing));
      }
      ensureRoom(input.file.size);
      const createdAt = now();
      const attachment: StoredAttachment = {
        id: input.id,
        itemId,
        name,
        type,
        size: input.file.size,
        addedBy,
        createdAt,
        fileKey: input.id,
      };
      files.set(attachment.fileKey, new Blob([input.file], { type }));
      replaceList({
        ...list,
        updatedAt: createdAt,
        attachments: [...list.attachments, attachment],
      });
      return checked(attachmentSchema, attachmentOf(attachment));
    },
    async attachmentFile(
      listId: string,
      itemId: string,
      attachmentId: string,
      signal?: AbortSignal,
    ) {
      stopIfAborted(signal);
      await begin("attachmentFile");
      stopIfAborted(signal);
      const { fileKey } = findAttachment(findList(listId), itemId, attachmentId);
      return files.get(fileKey) ?? fail(404, "attachment_not_found");
    },
    async deleteAttachment(listId: string, itemId: string, attachmentId: string) {
      await beginListChange("deleteAttachment");
      const list = findList(listId);
      findAttachment(list, itemId, attachmentId);
      replaceList({
        ...list,
        updatedAt: now(),
        attachments: list.attachments.filter((attachment) => attachment.id !== attachmentId),
      });
    },
  } satisfies TastikClient & {
    holdNext(operation: Operation): () => void;
    failNext(operation: Operation, error: Error): void;
    lastEmail: typeof account.lastEmail;
    openLink: (link: string) => Promise<void>;
    subscribe(): void;
    lapse(): void;
  };
}

export type LocalTastikClient = ReturnType<typeof createLocalTastikClient>;
