import {
  accountPreferencesSchema,
  changesListAppearance,
  createListSchema,
  duplicateListSchema,
  isV4FreeKind,
  listDetailSchema,
  listPreferencesSchema,
  listSchema,
  listSettingsFor,
  listsSchema,
  newAccountPreferences,
  newListDefaults,
  newListPreferences,
  updateAccountPreferencesSchema,
  updateListPreferencesSchema,
  updateListSchema,
  v4FreeLimits,
  widgetLimits,
  widgetList,
  widgetSnapshotSchema,
  type CreateList,
  type List,
} from "@tastik/contracts";
import type { TastikClient } from "../../../client.ts";
import { convertedRecord } from "../items.ts";
import { checked, fail, parse } from "./local-answers.ts";
import { requireStorage } from "./local-attachments.ts";
import type { LocalSession } from "./local-session.ts";
import {
  canOpen,
  changeRefusal,
  deselectV4List,
  detailOf,
  findList,
  listChanged,
  liveAttachments,
  ownedLists,
  ownersList,
  replaceList,
  summaryOf,
  v4ItemCount,
  v4Selection,
  visibleLists,
  type ListWatcher,
  type Person,
  type StoredList,
} from "./local-world.ts";

export function requireListRoom({ world, limits }: LocalSession, me: Person, adding = 1) {
  if (ownedLists(world, me.id).length + adding > limits.listsPerAccount) {
    fail(409, "list_limit_reached");
  }
}

function requireNewList(session: LocalSession, me: Person, listId: string) {
  if (session.world.lists.some((list) => list.id === listId)) fail(409, "id_taken");
  requireListRoom(session, me);
}

export function addList(session: LocalSession, me: Person, input: CreateList): List {
  const { world, now } = session;
  const { id, name, kind, icon, color, hideCheckboxes, showTotal } = parse(createListSchema, input);
  requireNewList(session, me, id);
  const createdAt = now();
  const list: StoredList = {
    id,
    name,
    kind,
    icon: icon ?? newListDefaults.icon,
    color: color ?? newListDefaults.color,
    hideCheckboxes: hideCheckboxes ?? newListDefaults.hideCheckboxes,
    showTotal: showTotal ?? listSettingsFor(kind).showsTotalWhenNew,
    createdAt,
    updatedAt: createdAt,
    owner: me.id,
    editors: [],
    invitations: [],
    records: [],
    tags: [],
    attachments: [],
    preferences: {},
  };
  world.lists = [list, ...world.lists];
  return checked(listSchema, summaryOf(world, me, list));
}

function copiedList(
  { now, newId }: LocalSession,
  me: Person,
  source: StoredList,
  { id, name }: { id: string; name: string },
): StoredList {
  const createdAt = now();
  const tagIds = new Map(source.tags.map((tag) => [tag.id, newId()]));
  const itemIds = new Map(source.records.map((record) => [record.id, newId()]));
  const chosen = source.preferences[me.id];
  return {
    ...source,
    id,
    name,
    createdAt,
    updatedAt: createdAt,
    owner: me.id,
    editors: [],
    invitations: [],
    preferences: chosen ? { [me.id]: chosen } : {},
    tags: source.tags.map((tag) => ({ ...tag, id: tagIds.get(tag.id)! })),
    records: source.records.map((record) => ({
      ...record,
      id: itemIds.get(record.id)!,
      listId: id,
      addedBy: null,
      tagId: record.tagId && tagIds.get(record.tagId)!,
    })),
    attachments: liveAttachments(source).map((attachment) => ({
      ...attachment,
      id: newId(),
      itemId: itemIds.get(attachment.itemId)!,
      addedBy: me.id,
      createdAt,
    })),
  };
}

export function localLists(
  session: LocalSession,
): Pick<
  TastikClient,
  | "listLists"
  | "getList"
  | "widgetSnapshot"
  | "watchList"
  | "createList"
  | "updateList"
  | "duplicateList"
  | "deleteList"
  | "updateListPreferences"
  | "preferences"
  | "updatePreferences"
> {
  const { world, subscription, begin, beginRead, beginSubscribed, changeList, now } = session;
  return {
    async listLists(signal) {
      const me = await beginRead("listLists", signal);
      const newest = visibleLists(world, me).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return checked(
        listsSchema,
        newest.map((list) => summaryOf(world, me, list)),
      );
    },
    async getList(listId, signal) {
      const me = await beginRead("getList", signal);
      return checked(listDetailSchema, detailOf(world, me, findList(world, me, listId)));
    },
    async widgetSnapshot(signal) {
      const me = await beginRead("widgetSnapshot", signal);
      const newest = visibleLists(world, me).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return checked(widgetSnapshotSchema, {
        lists: newest.slice(0, widgetLimits.lists).map((list) => {
          const { items, preferences } = detailOf(world, me, list);
          const readOnly = changeRefusal(world, me, list, "edit") !== undefined;
          return widgetList(list, items, preferences, readOnly);
        }),
      });
    },
    watchList(listId, watch) {
      let stopped = false;
      let watcher: ListWatcher | undefined;
      void begin("watchList").then(
        (me) => {
          if (stopped) return;
          const list = world.lists.find((entry) => entry.id === listId);
          if (!list || !canOpen(list, me.id)) return watch.ended();
          watcher = { listId, accountId: me.id, watch };
          world.watchers.add(watcher);
          watch.changed();
        },
        () => {
          if (!stopped) watch.ended();
        },
      );
      return () => {
        stopped = true;
        if (watcher) world.watchers.delete(watcher);
      };
    },
    async createList(input) {
      const me = await begin("createList");
      if (subscription.active()) return addList(session, me, input);
      const selected = v4Selection(world, me.id);
      if (
        !selected ||
        !isV4FreeKind(input.kind) ||
        changesListAppearance(input) ||
        selected.listIds.length >= v4FreeLimits.lists ||
        v4ItemCount(world, selected.listIds) > v4FreeLimits.items
      ) {
        fail(402, "subscription_required");
      }
      const list = addList(session, me, input);
      selected.listIds.push(list.id);
      return list;
    },
    updateList: (listId, input) =>
      changeList("updateList", listId, "edit", (me) => {
        const list = ownersList(world, me, listId);
        const changes = parse(updateListSchema, input);
        if (changesListAppearance(changes, list)) subscription.requireSubscription();
        const updatedAt = now();
        const kind = changes.kind ?? list.kind;
        if (!isV4FreeKind(kind)) {
          subscription.requireSubscription();
          deselectV4List(world, list);
        }
        const records =
          kind === "multi"
            ? list.records
            : list.records.map((record) =>
                record.kind === kind ? record : { ...convertedRecord(record, kind), updatedAt },
              );
        const defined = Object.fromEntries(
          Object.entries(changes).filter(([, value]) => value !== undefined),
        );
        const next = { ...list, ...defined, records, updatedAt };
        replaceList(world, next);
        return checked(listSchema, summaryOf(world, me, next));
      }),
    async duplicateList(listId, input) {
      const me = await beginSubscribed("duplicateList");
      const source = findList(world, me, listId);
      const settings = parse(duplicateListSchema, input);
      requireNewList(session, me, settings.id);
      const copy = copiedList(session, me, source, settings);
      requireStorage(
        session,
        me.id,
        copy.attachments.reduce((total, { size }) => total + size, 0),
      );
      world.lists = [copy, ...world.lists];
      return checked(listSchema, summaryOf(world, me, copy));
    },
    deleteList: (listId) =>
      changeList("deleteList", listId, "reduce", (me) => {
        deselectV4List(world, ownersList(world, me, listId));
        world.lists = world.lists.filter((list) => list.id !== listId);
        listChanged(world, listId);
      }),
    async updateListPreferences(listId, input) {
      const me = await begin("updateListPreferences");
      const list = findList(world, me, listId);
      const changes = parse(updateListPreferencesSchema, input);
      const next = { ...(list.preferences[me.id] ?? newListPreferences), ...changes };
      replaceList(world, { ...list, preferences: { ...list.preferences, [me.id]: next } });
      return checked(listPreferencesSchema, next);
    },
    async preferences(signal) {
      const me = await beginRead("preferences", signal);
      return checked(
        accountPreferencesSchema,
        world.preferences.get(me.id) ?? newAccountPreferences,
      );
    },
    async updatePreferences(input) {
      const me = await begin("updatePreferences");
      const next = {
        ...(world.preferences.get(me.id) ?? newAccountPreferences),
        ...parse(updateAccountPreferencesSchema, input),
      };
      world.preferences.set(me.id, next);
      return checked(accountPreferencesSchema, next);
    },
  };
}
