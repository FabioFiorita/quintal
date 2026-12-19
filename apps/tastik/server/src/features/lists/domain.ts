import { attachmentOf, type Attachment, type AttachmentRecord } from "../attachments/domain.ts";

export type ItemKind = "simple" | "stepper" | "calculator" | "kanban";
export type ListKind = ItemKind | "multi";
export type Stage = "todo" | "doing" | "done";
export type ListSort = "created" | "updated" | "name";
export type ListIcon =
  | "list"
  | "cart"
  | "luggage"
  | "house"
  | "gift"
  | "utensils"
  | "book"
  | "briefcase"
  | "heart"
  | "star"
  | "plane"
  | "wrench"
  | "dumbbell"
  | "paw"
  | "car"
  | "sprout";
export type ListColor =
  | "stone"
  | "red"
  | "orange"
  | "amber"
  | "green"
  | "teal"
  | "sky"
  | "blue"
  | "violet"
  | "pink";
export type ItemSort = "manual" | ListSort;
export type Role = "owner" | "editor";

export interface List {
  id: string;
  name: string;
  kind: ListKind;
  icon: ListIcon;
  color: ListColor;
  hideCheckboxes: boolean;
  showTotal: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ListSettings {
  icon: ListIcon;
  color: ListColor;
  hideCheckboxes: boolean;
}

export interface ListPreferences {
  showCompleted: boolean;
  itemSort: { by: ItemSort; ascending: boolean };
}

export interface AccountPreferences {
  listSort: { by: ListSort; ascending: boolean };
  lastListId: string | null;
}

export interface ListAccess extends List {
  role: Role;
  shared: boolean;
}

export interface ListSummary extends ListAccess {
  itemCount: number;
  doneCount: number;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
}

interface ItemBase {
  id: string;
  listId: string;
  name: string;
  notes: string;
  url: string | null;
  tagId: string | null;
  addedBy: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type Item =
  | (ItemBase & { kind: "simple"; done: boolean })
  | (ItemBase & { kind: "stepper"; done: boolean; count: number; step: number })
  | (ItemBase & { kind: "calculator"; done: boolean; amount: number })
  | (ItemBase & { kind: "kanban"; stage: Stage });

export interface Tag {
  id: string;
  name: string;
}

export interface RecentList {
  list: List;
  ownerId: string;
  items: Item[];
  preferences: ListPreferences | undefined;
}

export interface ListDetail extends ListSummary {
  items: Item[];
  tags: Tag[];
  attachments: Attachment[];
  preferences: ListPreferences;
  members: Member[];
}

export interface ItemRecord {
  id: string;
  listId: string;
  kind: ItemKind;
  name: string;
  notes: string;
  url: string | null;
  tagId: string | null;
  addedBy: string | null;
  version: number;
  done: boolean | null;
  count: number | null;
  step: number | null;
  amount: number | null;
  stage: Stage | null;
  createdAt: string;
  updatedAt: string;
}

export interface ItemChanges {
  name?: string;
  notes?: string;
  url?: string | null;
  tagId?: string | null;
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
  | "id_taken"
  | "item_changed"
  | "tag_not_found"
  | "tag_name_taken"
  | "tag_limit_reached"
  | "forbidden"
  | "email_not_verified"
  | "invitation_not_found"
  | "collaborator_not_found"
  | "already_on_list"
  | "collaborator_limit_reached"
  | "attachment_not_found"
  | "file_too_large"
  | "storage_limit_exceeded"
  | "owner_subscription_required"
  | "starter_list_made";

export class ListsError extends Error {
  readonly code: ListsErrorCode;

  constructor(code: ListsErrorCode) {
    super(code);
    this.name = "ListsError";
    this.code = code;
  }
}

export interface ListRules {
  limits: {
    listsPerAccount: number;
    itemsPerList: number;
    tagsPerList: number;
    searchResults: number;
    collaboratorsPerList: number;
  };
  newListDefaults: ListSettings;
  listSettingsFor: (kind: ListKind) => { showsTotalWhenNew: boolean };
  isDone: (item: Item) => boolean;
  newListPreferences: ListPreferences;
  newAccountPreferences: AccountPreferences;
  itemFields: Record<ItemKind, readonly string[]>;
  versionedItemFields: readonly string[];
  newItemDefaults: {
    simple: { done: boolean };
    stepper: { done: boolean; count: number; step: number };
    calculator: { done: boolean; amount: number };
    kanban: { stage: Stage };
  };
}

export interface ListStore {
  forV4Owner(accountId: string, listId: string | undefined, reducing: boolean): Promise<ListStore>;
  lists(accountId: string): Promise<ListSummary[]>;
  recentLists(accountId: string, limit: number): Promise<RecentList[]>;
  list(accountId: string, listId: string): Promise<ListAccess | undefined>;
  listOwner(accountId: string, listId: string): Promise<string | undefined>;
  listDetail(
    accountId: string,
    listId: string,
  ): Promise<
    | {
        list: ListAccess;
        items: Item[];
        tags: Tag[];
        attachments: AttachmentRecord[];
        preferences: ListPreferences | undefined;
        members: Member[];
      }
    | undefined
  >;
  listRecords(
    accountId: string,
    listId: string,
  ): Promise<{ list: ListAccess; records: ItemRecord[] } | undefined>;
  itemAddition(
    accountId: string,
    listId: string,
    itemId: string,
    tagId: string | null,
  ): Promise<
    | {
        list: ListAccess;
        itemListId: string | undefined;
        itemCount: number;
        tagListId: string | undefined;
      }
    | undefined
  >;
  countLists(ownerId: string): Promise<number>;
  countItems(listId: string): Promise<number>;
  insertList(ownerId: string, list: List): Promise<void>;
  updateList(list: List, converted?: ItemRecord[]): Promise<void>;
  deleteList(listId: string): Promise<void>;
  deleteOwnedBy(ownerId: string): Promise<void>;
  insertItem(item: Item, before: string | null): Promise<void>;
  insertItems(listId: string, items: Item[], updatedAt: string): Promise<void>;
  itemListId(itemId: string): Promise<string | undefined>;
  itemRecords(listId: string): Promise<ItemRecord[]>;
  insertListCopy(
    ownerId: string,
    list: List,
    tags: Tag[],
    records: ItemRecord[],
    preferences: ListPreferences | undefined,
    attachments: AttachmentRecord[],
  ): Promise<void>;
  attachments(listId: string): Promise<AttachmentRecord[]>;
  listPreferences(accountId: string, listId: string): Promise<ListPreferences | undefined>;
  saveListPreferences(
    accountId: string,
    listId: string,
    preferences: ListPreferences,
  ): Promise<void>;
  accountPreferences(accountId: string): Promise<AccountPreferences | undefined>;
  saveAccountPreferences(accountId: string, preferences: AccountPreferences): Promise<void>;
  listIdTaken(listId: string): Promise<boolean>;
  starterListId(accountId: string): Promise<string | undefined>;
  insertStarterList(
    accountId: string,
    list: List,
    records: ItemRecord[],
  ): Promise<"saved" | "already_made">;
  updateItem(record: ItemRecord): Promise<void>;
  tags(listId: string): Promise<Tag[]>;
  tagListId(tagId: string): Promise<string | undefined>;
  insertTag(listId: string, tag: Tag, updatedAt: string): Promise<void>;
  renameTag(listId: string, tag: Tag, updatedAt: string): Promise<void>;
  deleteTag(listId: string, tagId: string, updatedAt: string): Promise<void>;
  search(accountId: string, text: string, limit: number): Promise<SearchMatches>;
  undoAddition(
    listId: string,
    expected: Extract<BulkItems, { action: "undoAdd" }>["expected"],
    updatedAt: string,
  ): Promise<void>;
  applyItemChanges(
    listId: string,
    changes: { updated: ItemRecord[]; deleted: string[]; updatedAt: string },
  ): Promise<void>;
  moveItem(item: Item, before: string | null): Promise<void>;
  deleteItem(listId: string, itemId: string, updatedAt: string): Promise<void>;
}

export interface ListsContext {
  store: ListStore;
  rules: ListRules;
  accountId: string;
  now(): string;
  newId(): string;
  ensureRoom(ownerId: string, bytes: number): Promise<void>;
}

export function itemOf(record: ItemRecord): Item {
  const { kind: _kind, done, count, step, amount, stage, ...base } = record;
  switch (record.kind) {
    case "simple":
      return { ...base, kind: "simple", done: done ?? false };
    case "stepper":
      return { ...base, kind: "stepper", done: done ?? false, count: count ?? 1, step: step ?? 1 };
    case "calculator":
      return { ...base, kind: "calculator", done: done ?? false, amount: amount ?? 0 };
    case "kanban":
      return { ...base, kind: "kanban", stage: stage ?? "todo" };
  }
}

export function recordOf(item: Item, previous: ItemRecord): ItemRecord {
  const { id, listId, kind, name, notes, url, tagId, addedBy, version, createdAt, updatedAt } =
    item;
  const base = {
    ...previous,
    id,
    listId,
    kind,
    name,
    notes,
    url,
    tagId,
    addedBy,
    version,
    createdAt,
    updatedAt,
  };
  switch (item.kind) {
    case "simple":
      return { ...base, done: item.done };
    case "stepper":
      return { ...base, done: item.done, count: item.count, step: item.step };
    case "calculator":
      return { ...base, done: item.done, amount: item.amount };
    case "kanban":
      return { ...base, stage: item.stage };
  }
}

function withChanges(source: Item, changes: ItemChanges): Item {
  const name = changes.name ?? source.name;
  const item = {
    ...source,
    notes: changes.notes ?? source.notes,
    url: changes.url === undefined ? source.url : changes.url,
    tagId: changes.tagId === undefined ? source.tagId : changes.tagId,
  };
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

async function accessibleRecords({ store, accountId }: ListsContext, listId: string) {
  const found = await store.listRecords(accountId, listId);
  if (!found) throw new ListsError("list_not_found");
  return found;
}

function recordIn(records: ItemRecord[], itemId: string) {
  const index = records.findIndex((entry) => entry.id === itemId);
  const record = records[index];
  if (!record) throw new ListsError("item_not_found");
  return { record, next: records[index + 1] };
}

async function ownedItem(context: ListsContext, listId: string, itemId: string) {
  const { records } = await accessibleRecords(context, listId);
  return itemOf(recordIn(records, itemId).record);
}

async function ownedRecords(context: ListsContext, listId: string, itemId: string) {
  const { list, records } = await accessibleRecords(context, listId);
  return { list, ...recordIn(records, itemId) };
}

async function replayedAdd(
  context: ListsContext,
  listId: string,
  itemId: string,
  existingList: string | undefined,
) {
  if (existingList === undefined) return undefined;
  if (existingList !== listId) throw new ListsError("id_taken");
  return ownedItem(context, listId, itemId);
}

export function listLists({ store, accountId }: ListsContext) {
  return store.lists(accountId);
}

export async function getList(context: ListsContext, listId: string): Promise<ListDetail> {
  const detail = await context.store.listDetail(context.accountId, listId);
  if (!detail) throw new ListsError("list_not_found");
  const { list, items, tags, attachments, preferences, members } = detail;
  return {
    ...list,
    itemCount: items.length,
    doneCount: items.filter(context.rules.isDone).length,
    items,
    tags,
    attachments: attachments.map(attachmentOf),
    preferences: preferences ?? context.rules.newListPreferences,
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
}: ListDetail): ListSummary {
  return summary;
}

export async function listSummary(context: ListsContext, listId: string) {
  return summaryOf(await getList(context, listId));
}

export async function createList(
  context: ListsContext,
  input: { id: string; name: string; kind: ListKind; showTotal?: boolean } & Partial<ListSettings>,
): Promise<ListSummary> {
  const { store, rules, accountId } = context;
  if (await store.listIdTaken(input.id)) throw new ListsError("id_taken");
  await ensureRoomForList(context);
  const createdAt = context.now();
  const list: List = {
    id: input.id,
    name: input.name,
    kind: input.kind,
    icon: input.icon ?? rules.newListDefaults.icon,
    color: input.color ?? rules.newListDefaults.color,
    hideCheckboxes: input.hideCheckboxes ?? rules.newListDefaults.hideCheckboxes,
    showTotal: input.showTotal ?? rules.listSettingsFor(input.kind).showsTotalWhenNew,
    createdAt,
    updatedAt: createdAt,
  };
  await store.insertList(accountId, list);
  return { ...list, role: "owner", shared: false, itemCount: 0, doneCount: 0 };
}

export async function updateList(
  context: ListsContext,
  listId: string,
  changes: { name?: string; kind?: ListKind; showTotal?: boolean } & Partial<ListSettings>,
): Promise<ListSummary> {
  const { role: _role, shared: _shared, ...list } = await ownersList(context, listId);
  const updatedAt = context.now();
  const next: List = {
    ...list,
    name: changes.name ?? list.name,
    kind: changes.kind ?? list.kind,
    icon: changes.icon ?? list.icon,
    color: changes.color ?? list.color,
    hideCheckboxes: changes.hideCheckboxes ?? list.hideCheckboxes,
    showTotal: changes.showTotal ?? list.showTotal,
    updatedAt,
  };
  if (next.kind === list.kind) {
    await context.store.updateList(next);
  } else {
    const records = await context.store.itemRecords(listId);
    const kind = next.kind;
    const converted =
      kind === "multi"
        ? []
        : records
            .filter((record) => record.kind !== kind)
            .map((record) => ({ ...convertedRecord(context.rules, record, kind), updatedAt }));
    await context.store.updateList(next, converted);
  }
  return listSummary(context, listId);
}

export function convertedRecord(rules: ListRules, record: ItemRecord, kind: ItemKind): ItemRecord {
  if (record.kind === kind) return record;
  const filled = {
    ...record,
    count: record.count ?? rules.newItemDefaults.stepper.count,
    step: record.step ?? rules.newItemDefaults.stepper.step,
    amount: record.amount ?? rules.newItemDefaults.calculator.amount,
  };
  if (kind === "kanban") {
    const kept = record.stage !== null && record.stage !== "done" ? record.stage : "todo";
    return { ...filled, kind, stage: record.done ? "done" : kept };
  }
  const done = record.kind === "kanban" ? record.stage === "done" : (record.done ?? false);
  return { ...filled, kind, done };
}

export async function duplicateList(
  context: ListsContext,
  listId: string,
  input: { id: string; name: string },
): Promise<ListSummary> {
  const { store, accountId } = context;
  const { role: _role, shared: _shared, ...source } = await accessibleList(context, listId);
  if (await store.listIdTaken(input.id)) throw new ListsError("id_taken");
  await ensureRoomForList(context);
  const createdAt = context.now();
  const copy: List = { ...source, id: input.id, name: input.name, createdAt, updatedAt: createdAt };
  const tagIds = new Map((await store.tags(listId)).map((tag) => [tag.id, context.newId()]));
  const tags = (await store.tags(listId)).map((tag) => ({ ...tag, id: tagIds.get(tag.id)! }));
  const itemIds = new Map<string, string>();
  const records = (await store.itemRecords(listId)).map((record) => {
    const id = context.newId();
    itemIds.set(record.id, id);
    return {
      ...record,
      id,
      listId: copy.id,
      tagId: record.tagId === null ? null : (tagIds.get(record.tagId) ?? null),
      addedBy: null,
    };
  });
  const files = (await store.attachments(listId)).map((attachment) => ({
    ...attachment,
    id: context.newId(),
    itemId: itemIds.get(attachment.itemId)!,
    listId: copy.id,
    ownerId: accountId,
    addedBy: accountId,
    createdAt,
  }));
  await context.ensureRoom(
    accountId,
    files.reduce((total, file) => total + file.size, 0),
  );
  await store.insertListCopy(
    accountId,
    copy,
    tags,
    records,
    await store.listPreferences(accountId, listId),
    files,
  );
  return listSummary(context, copy.id);
}

export async function updateListPreferences(
  context: ListsContext,
  listId: string,
  changes: Partial<ListPreferences>,
): Promise<ListPreferences> {
  const { preferences } = await getList(context, listId);
  const next = { ...preferences, ...changes };
  await context.store.saveListPreferences(context.accountId, listId, next);
  return next;
}

export async function accountPreferences(context: ListsContext): Promise<AccountPreferences> {
  return (
    (await context.store.accountPreferences(context.accountId)) ??
    context.rules.newAccountPreferences
  );
}

export async function updateAccountPreferences(
  context: ListsContext,
  changes: Partial<AccountPreferences>,
): Promise<AccountPreferences> {
  const next = { ...(await accountPreferences(context)), ...changes };
  await context.store.saveAccountPreferences(context.accountId, next);
  return next;
}

export async function deleteList(context: ListsContext, listId: string) {
  await ownersList(context, listId);
  await context.store.deleteList(listId);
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

export interface NewItem extends ItemChanges {
  name: string;
  kind?: ItemKind;
}

function kindIn(
  rules: ListRules,
  listKind: ListKind,
  requested: ItemKind | undefined,
  fields: ItemChanges,
): ItemKind {
  const kind = requested ?? (listKind === "multi" ? "simple" : listKind);
  if (listKind !== "multi" && kind !== listKind) throw new ListsError("item_kind_not_allowed");
  refuseFieldsOutside(rules, kind, fields);
  return kind;
}

function freshItem(
  context: ListsContext,
  identity: { id: string; listId: string; kind: ItemKind; name: string },
  fields: ItemChanges,
  createdAt: string,
): Item {
  const base = {
    ...identity,
    notes: "",
    url: null,
    tagId: null,
    addedBy: context.accountId,
    version: 1,
    createdAt,
    updatedAt: createdAt,
  };
  return withChanges({ ...base, ...context.rules.newItemDefaults[identity.kind] } as Item, fields);
}

function freshItems(context: ListsContext, list: List, items: NewItem[], createdAt: string) {
  return items.map(({ kind: requested, name, ...fields }) =>
    freshItem(
      context,
      {
        id: context.newId(),
        listId: list.id,
        kind: kindIn(context.rules, list.kind, requested, fields),
        name,
      },
      fields,
      createdAt,
    ),
  );
}

export async function listWithRoomForItems(context: ListsContext, listId: string) {
  const list = await accessibleList(context, listId);
  if ((await context.store.countItems(listId)) >= context.rules.limits.itemsPerList) {
    throw new ListsError("item_limit_reached");
  }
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
  const count = await context.store.countItems(listId);
  if (count + items.length > context.rules.limits.itemsPerList) {
    throw new ListsError("item_limit_reached");
  }
  await context.store.insertItems(listId, items, createdAt);
  return items;
}

export async function existingListFrom(
  context: ListsContext,
  listId: string,
): Promise<ListDetail | undefined> {
  if (!(await context.store.listIdTaken(listId))) return undefined;
  const list = await context.store.list(context.accountId, listId);
  if (list?.role !== "owner") throw new ListsError("id_taken");
  return getList(context, listId);
}

export async function ensureRoomForList({ store, rules, accountId }: ListsContext) {
  if ((await store.countLists(accountId)) >= rules.limits.listsPerAccount) {
    throw new ListsError("list_limit_reached");
  }
}

function newListWithItems(
  context: ListsContext,
  input: { id: string; name: string; kind: ListKind; icon: ListIcon; color?: ListColor },
  newItems: NewItem[],
  tags: Tag[],
) {
  const { rules } = context;
  if (newItems.length > rules.limits.itemsPerList) throw new ListsError("item_limit_reached");
  if (tags.length > rules.limits.tagsPerList) throw new ListsError("tag_limit_reached");
  const firstNamed = (tag: Tag) => tags.findIndex((other) => sameName(other.name, tag.name));
  if (tags.some((tag, index) => firstNamed(tag) !== index)) throw new ListsError("tag_name_taken");
  const tagIds = new Set(tags.map((tag) => tag.id));
  if (newItems.some(({ tagId }) => typeof tagId === "string" && !tagIds.has(tagId))) {
    throw new ListsError("tag_not_found");
  }
  const createdAt = context.now();
  const list: List = {
    ...input,
    color: input.color ?? rules.newListDefaults.color,
    hideCheckboxes: rules.newListDefaults.hideCheckboxes,
    showTotal: rules.listSettingsFor(input.kind).showsTotalWhenNew,
    createdAt,
    updatedAt: createdAt,
  };
  const records = freshItems(context, list, newItems, createdAt).map((item) =>
    recordOf(item, { ...item, done: null, count: null, step: null, amount: null, stage: null }),
  );
  return { list, records };
}

export async function createListWithItems(
  context: ListsContext,
  input: { id: string; name: string; kind: ListKind; icon: ListIcon; color?: ListColor },
  newItems: NewItem[],
  tags: Tag[] = [],
): Promise<ListDetail> {
  const { list, records } = newListWithItems(context, input, newItems, tags);
  if (await context.store.listIdTaken(input.id)) throw new ListsError("id_taken");
  await ensureRoomForList(context);
  await context.store.insertListCopy(context.accountId, list, tags, records, undefined, []);
  return getList(context, list.id);
}

async function madeStarterList(context: ListsContext, listId: string) {
  const list = await context.store.list(context.accountId, listId);
  if (list?.role !== "owner") throw new ListsError("starter_list_made");
  return getList(context, listId);
}

export async function createStarterList(
  context: ListsContext,
  input: { id: string; name: string; kind: ListKind; icon?: ListIcon; color?: ListColor },
  newItems: NewItem[],
): Promise<ListDetail> {
  const { store, accountId, rules } = context;
  const made = await store.starterListId(accountId);
  if (made !== undefined) return madeStarterList(context, made);
  const { list, records } = newListWithItems(
    context,
    { ...input, icon: input.icon ?? rules.newListDefaults.icon },
    newItems,
    [],
  );
  if (await store.listIdTaken(input.id)) throw new ListsError("id_taken");
  await ensureRoomForList(context);
  const saved = await store.insertStarterList(accountId, list, records);
  if (saved === "already_made") {
    const first = await store.starterListId(accountId);
    if (first === undefined) throw new ListsError("starter_list_made");
    return madeStarterList(context, first);
  }
  return getList(context, list.id);
}

export async function duplicateItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  input: { id: string },
): Promise<Item> {
  const { record, next } = await ownedRecords(context, listId, itemId);
  const replayed = await replayedAdd(
    context,
    listId,
    input.id,
    await context.store.itemListId(input.id),
  );
  if (replayed) return replayed;
  if ((await context.store.countItems(listId)) >= context.rules.limits.itemsPerList) {
    throw new ListsError("item_limit_reached");
  }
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

export async function updateItem(
  context: ListsContext,
  listId: string,
  itemId: string,
  changes: ItemChanges & { kind?: ItemKind; version?: number },
): Promise<Item> {
  const { rules } = context;
  const { list, record } = await ownedRecords(context, listId, itemId);
  const { kind, version, ...fieldChanges } = changes;
  const edits = rules.versionedItemFields.some(
    (field) => changes[field as keyof typeof changes] !== undefined,
  );
  if (edits && version === undefined) throw new ListsError("invalid_input");
  if (edits && version !== record.version) throw new ListsError("item_changed");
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
  const { records } = await accessibleRecords(context, listId);
  const item = itemOf(recordIn(records, itemId).record);
  if (move.stage !== undefined && item.kind !== "kanban") throw new ListsError("invalid_input");
  if (move.before === itemId) throw new ListsError("invalid_input");
  if (move.before !== null) recordIn(records, move.before);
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

export type BulkItems =
  | { action: "complete" | "reopen"; itemIds?: string[] }
  | {
      action: "undoAdd";
      expected: {
        id: string;
        version: number;
        updatedAt: string;
        state: boolean | Stage;
        count: number | null;
      }[];
    }
  | { action: "delete"; itemIds: string[] }
  | { action: "tag"; itemIds: string[]; tagId: string | null }
  | { action: "deleteCompleted" | "reverseSigns" };

function recordIsDone(record: ItemRecord) {
  return record.kind === "kanban" ? record.stage === "done" : record.done === true;
}

function ticked(record: ItemRecord, done: boolean): ItemRecord {
  if (record.kind !== "kanban") return record.done === done ? record : { ...record, done };
  if (done) return record.stage === "done" ? record : { ...record, stage: "done" };
  return record.stage === "done" ? { ...record, stage: "todo" } : record;
}

export async function bulkChangeItems(
  context: ListsContext,
  listId: string,
  change: BulkItems,
): Promise<ListDetail> {
  const { records } = await accessibleRecords(context, listId);
  if (change.action === "tag") await requireTag(context, listId, change.tagId);
  const updatedAt = context.now();
  const chosen = (record: ItemRecord) =>
    !("itemIds" in change) || change.itemIds === undefined || change.itemIds.includes(record.id);
  let updated: ItemRecord[] = [];
  let deleted: string[] = [];
  switch (change.action) {
    case "undoAdd":
      await context.store.undoAddition(listId, change.expected, updatedAt);
      return getList(context, listId);
    case "complete":
    case "reopen": {
      const done = change.action === "complete";
      updated = records.filter(chosen).flatMap((record) => {
        const next = ticked(record, done);
        return next === record ? [] : [next];
      });
      break;
    }
    case "delete":
      deleted = records.filter(chosen).map((record) => record.id);
      break;
    case "tag":
      updated = records
        .filter((record) => chosen(record) && record.tagId !== change.tagId)
        .map((record) => ({ ...record, tagId: change.tagId, version: record.version + 1 }));
      break;
    case "deleteCompleted":
      deleted = records.filter(recordIsDone).map((record) => record.id);
      break;
    case "reverseSigns":
      updated = records
        .filter((record) => record.kind === "calculator" && (record.amount ?? 0) !== 0)
        .map((record) => ({
          ...record,
          amount: -(record.amount ?? 0),
          version: record.version + 1,
        }));
      break;
  }
  await context.store.applyItemChanges(listId, {
    updated: updated.map((record) => ({ ...record, updatedAt })),
    deleted,
    updatedAt,
  });
  return getList(context, listId);
}

async function requireTag(context: ListsContext, listId: string, tagId: string | null | undefined) {
  if (tagId === undefined || tagId === null) return;
  if ((await context.store.tagListId(tagId)) !== listId) throw new ListsError("tag_not_found");
}

export function sameName(a: string, b: string) {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

export function tagIdNamed(tags: readonly Tag[]) {
  return (name: string) => tags.find((tag) => sameName(tag.name, name))?.id;
}

export async function createTag(
  context: ListsContext,
  listId: string,
  input: { id: string; name: string },
): Promise<Tag> {
  await accessibleList(context, listId);
  const tags = await context.store.tags(listId);
  const replayed = tags.find((tag) => tag.id === input.id);
  if (replayed) return replayed;
  if ((await context.store.tagListId(input.id)) !== undefined) throw new ListsError("id_taken");
  if (tags.some((tag) => sameName(tag.name, input.name))) throw new ListsError("tag_name_taken");
  if (tags.length >= context.rules.limits.tagsPerList) throw new ListsError("tag_limit_reached");
  const tag = { id: input.id, name: input.name };
  await context.store.insertTag(listId, tag, context.now());
  return tag;
}

export async function renameTag(
  context: ListsContext,
  listId: string,
  tagId: string,
  input: { name: string },
): Promise<Tag> {
  await accessibleList(context, listId);
  const tags = await context.store.tags(listId);
  if (!tags.some((tag) => tag.id === tagId)) throw new ListsError("tag_not_found");
  if (tags.some((tag) => tag.id !== tagId && sameName(tag.name, input.name))) {
    throw new ListsError("tag_name_taken");
  }
  const tag = { id: tagId, name: input.name };
  await context.store.renameTag(listId, tag, context.now());
  return tag;
}

export async function deleteTag(context: ListsContext, listId: string, tagId: string) {
  await accessibleList(context, listId);
  await requireTag(context, listId, tagId);
  await context.store.deleteTag(listId, tagId, context.now());
}

export type ListReference = Pick<List, "id" | "name" | "kind" | "icon" | "color">;

export interface SearchMatches {
  lists: ListReference[];
  tags: { list: ListReference; tag: Tag }[];
  items: { list: ListReference; record: ItemRecord }[];
}

export type SearchResult =
  | { match: "list"; list: ListReference }
  | { match: "item"; list: ListReference; item: Item }
  | { match: "tag"; list: ListReference; tag: Tag };

export async function search(
  context: ListsContext,
  text: string,
): Promise<{ results: SearchResult[]; more: boolean }> {
  const limit = context.rules.limits.searchResults;
  const found = await context.store.search(context.accountId, text, limit + 1);
  const all: SearchResult[] = [
    ...found.lists.map((list) => ({ match: "list" as const, list })),
    ...found.tags.map(({ list, tag }) => ({ match: "tag" as const, list, tag })),
    ...found.items.map(({ list, record }) => ({
      match: "item" as const,
      list,
      item: itemOf(record),
    })),
  ];
  return { results: all.slice(0, limit), more: all.length > limit };
}
