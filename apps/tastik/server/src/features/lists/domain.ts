import { accessibleList, getList, listSummary, ownersList } from "./access/domain.ts";
import { convertedRecord, freshItems, recordOf } from "./items/records.pure.ts";
import {
  ListsError,
  type AccountPreferences,
  type List,
  type ListColor,
  type ListDetail,
  type ListIcon,
  type ListKind,
  type ListPreferences,
  type ListsContext,
  type ListSettings,
  type ListSummary,
  type NewItem,
  type Tag,
} from "./model.pure.ts";
import { sameName } from "./tags/domain.ts";

export { accessibleList, getList, listOwner, listSummary, ownersList } from "./access/domain.ts";
export {
  addItems,
  bulkChangeItems,
  createItem,
  deleteItem,
  duplicateItem,
  listWithRoomForItems,
  moveItem,
  updateItem,
} from "./items/domain.ts";
export {
  ListsError,
  statusFor,
  type Item,
  type ItemRecord,
  type List,
  type ListAccess,
  type ListColor,
  type ListDetail,
  type ListIcon,
  type ListKind,
  type ListPreferences,
  type ListReference,
  type ListRules,
  type ListsContext,
  type ListsErrorCode,
  type ListStore,
  type ListSummary,
  type NewItem,
  type RecentList,
  type Stage,
  type Tag,
} from "./model.pure.ts";
export { search } from "./search/domain.ts";
export { createTag, deleteTag, renameTag, sameName, tagIdNamed } from "./tags/domain.ts";

export function listLists({ store, accountId }: ListsContext) {
  return store.lists(accountId);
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
  const sourceTags = await store.tags(listId);
  const tagIds = new Map(sourceTags.map((tag) => [tag.id, context.newId()]));
  const tags = sourceTags.map((tag) => ({ ...tag, id: tagIds.get(tag.id)! }));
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
