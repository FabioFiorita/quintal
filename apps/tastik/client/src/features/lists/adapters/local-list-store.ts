import {
  changesListAppearance,
  isDone,
  isV4FreeKind,
  searchText,
  type Role,
} from "@tastik/contracts";
import type { AttachmentRecord, ListAccess, ListRecord, ListStore } from "@tastik/server/domain";
import { itemOf } from "../items.ts";
import { TastikApiError } from "../../../product.ts";
import { requireFreeEdit, type FreeEdit } from "./local-free-edit.ts";
import { localItemStore, newRow, recordOf, recordsOf, saveRecords } from "./local-item-store.ts";
import { byTagName, localTagStore, tagOf, tagsOf } from "./local-tag-store.ts";
import {
  canOpen,
  compareText,
  isLive,
  type LocalTables,
  type LocalTastikWorld,
  type StoredList,
} from "./local-world.ts";

function settingsOf({ ownerId: _ownerId, ...list }: StoredList): ListRecord {
  return list;
}

function referenceOf({ id, name, kind, icon, color }: StoredList) {
  return { id, name, kind, icon, color };
}

function accessOf(tables: LocalTables, list: StoredList, accountId: string): ListAccess {
  const onList = ({ listId }: { listId: string }) => listId === list.id;
  return {
    ...settingsOf(list),
    role: list.ownerId === accountId ? "owner" : "editor",
    shared: tables.members.some(onList) || tables.invitations.some(onList),
  };
}

function membersOf({ tables, people }: LocalTastikWorld, list: StoredList) {
  const person = (accountId: string, role: Role) => {
    const found = people.get(accountId);
    return found ? [{ id: found.id, name: found.name, email: found.email, role }] : [];
  };
  return [
    ...person(list.ownerId, "owner"),
    ...tables.members
      .filter(({ listId }) => listId === list.id)
      .flatMap(({ accountId }) => person(accountId, "editor")),
  ];
}

function attachmentsOf(tables: LocalTables, listId: string): AttachmentRecord[] {
  return tables.attachments
    .filter((attachment) => attachment.listId === listId && isLive(tables, attachment))
    .sort((a, b) => compareText(a.createdAt, b.createdAt))
    .map(({ deletedAt: _deletedAt, ...attachment }) => attachment);
}

function without<Row extends { readonly listId: string }>(rows: readonly Row[], gone: Set<string>) {
  return rows.filter(({ listId }) => !gone.has(listId));
}

function deleteLists(tables: LocalTables, gone: Set<string>) {
  tables.lists = tables.lists.filter(({ id }) => !gone.has(id));
  tables.items = without(tables.items, gone);
  tables.tags = without(tables.tags, gone);
  tables.members = without(tables.members, gone);
  tables.invitations = without(tables.invitations, gone);
  tables.listPreferences = without(tables.listPreferences, gone);
  tables.v4ActiveLists = without(tables.v4ActiveLists, gone);
}

function localPreferenceStore(tables: LocalTables) {
  const listPreferences: ListStore["listPreferences"] = async (accountId, listId) =>
    tables.listPreferences.find((row) => row.accountId === accountId && row.listId === listId)
      ?.preferences;
  return {
    listPreferences,
    async saveListPreferences(accountId, listId, preferences) {
      tables.listPreferences = [
        ...tables.listPreferences.filter(
          (row) => row.accountId !== accountId || row.listId !== listId,
        ),
        { accountId, listId, preferences },
      ];
    },
    accountPreferences: async (accountId) => tables.accountPreferences.get(accountId),
    async saveAccountPreferences(accountId, preferences) {
      tables.accountPreferences.set(accountId, preferences);
    },
  } satisfies Partial<ListStore>;
}

function searched(
  tables: LocalTables,
  opened: readonly StoredList[],
  text: string,
  limit: number,
): Awaited<ReturnType<ListStore["search"]>> {
  const needle = searchText(text);
  const has = (value: string) => searchText(value).includes(needle);
  const references = new Map(opened.map((list) => [list.id, referenceOf(list)]));
  const inList = <Row extends { readonly listId: string }>(row: Row) => {
    const list = references.get(row.listId);
    return list ? [{ list, row }] : [];
  };
  return {
    lists: opened
      .filter((list) => has(list.name))
      .sort(
        (a, b) =>
          compareText(searchText(a.name), searchText(b.name)) || compareText(a.name, b.name),
      )
      .slice(0, limit)
      .map(referenceOf),
    tags: tables.tags
      .filter((tag) => has(tag.name))
      .sort(byTagName)
      .flatMap(inList)
      .slice(0, limit)
      .map(({ list, row }) => ({ list, tag: tagOf(row) })),
    items: tables.items
      .filter((item) => has(item.name) || has(item.notes))
      .sort((a, b) => compareText(b.updatedAt, a.updatedAt))
      .flatMap(inList)
      .slice(0, limit)
      .map(({ list, row }) => ({ list, record: recordOf(row) })),
  };
}

export function localListStore(world: LocalTastikWorld, free?: FreeEdit): ListStore {
  const { tables } = world;
  const preferences = localPreferenceStore(tables);

  function allow(adding?: "item" | "tag") {
    if (free) requireFreeEdit(tables, free, adding);
  }

  function opened(accountId: string, listId: string) {
    const list = tables.lists.find((row) => row.id === listId);
    return list && canOpen(tables, list, accountId) ? list : undefined;
  }

  function allOpened(accountId: string) {
    return tables.lists.filter((list) => canOpen(tables, list, accountId));
  }

  function newestFirst(accountId: string, by: "createdAt" | "updatedAt") {
    return allOpened(accountId)
      .reverse()
      .sort((a, b) => compareText(b[by], a[by]));
  }

  return {
    ...localItemStore(tables, allow),
    ...localTagStore(tables, allow),
    ...preferences,
    async forV4Owner(accountId, listId, reducing) {
      const edit = { accountId, listId, reducing };
      requireFreeEdit(tables, edit);
      return localListStore(world, edit);
    },
    async lists(accountId) {
      return newestFirst(accountId, "createdAt").map((list) => {
        const items = recordsOf(tables, list.id).map(itemOf);
        return {
          ...accessOf(tables, list, accountId),
          itemCount: items.length,
          doneCount: items.filter(isDone).length,
        };
      });
    },
    async recentLists(accountId, limit) {
      const recent = newestFirst(accountId, "updatedAt").slice(0, limit);
      return Promise.all(
        recent.map(async (list) => ({
          list: settingsOf(list),
          ownerId: list.ownerId,
          items: recordsOf(tables, list.id).map(itemOf),
          preferences: await preferences.listPreferences(accountId, list.id),
        })),
      );
    },
    async list(accountId, listId) {
      const list = opened(accountId, listId);
      return list && accessOf(tables, list, accountId);
    },
    listOwner: async (accountId, listId) => opened(accountId, listId)?.ownerId,
    async listDetail(accountId, listId) {
      const list = opened(accountId, listId);
      return (
        list && {
          list: accessOf(tables, list, accountId),
          items: recordsOf(tables, listId).map(itemOf),
          tags: tagsOf(tables, listId),
          attachments: attachmentsOf(tables, listId),
          preferences: await preferences.listPreferences(accountId, listId),
          members: membersOf(world, list),
        }
      );
    },
    async listRecords(accountId, listId) {
      const list = opened(accountId, listId);
      return (
        list && { list: accessOf(tables, list, accountId), records: recordsOf(tables, listId) }
      );
    },
    async itemAddition(accountId, listId, itemId, tagId) {
      const list = opened(accountId, listId);
      return (
        list && {
          list: accessOf(tables, list, accountId),
          itemListId: tables.items.find((item) => item.id === itemId)?.listId,
          itemCount: recordsOf(tables, listId).length,
          tagListId: tables.tags.find((tag) => tag.id === tagId)?.listId,
        }
      );
    },
    countLists: async (ownerId) => tables.lists.filter((list) => list.ownerId === ownerId).length,
    listIdTaken: async (listId) => tables.lists.some((list) => list.id === listId),
    starterListId: async (accountId) => tables.starterLists.get(accountId),
    async insertStarterList(ownerId, list, records) {
      if (tables.starterLists.has(ownerId)) return "already_made";
      tables.starterLists.set(ownerId, list.id);
      tables.lists = [...tables.lists, { ...list, ownerId }];
      tables.items = [
        ...tables.items,
        ...records.map((record, index) => newRow(record, index + 1)),
      ];
      return "saved";
    },
    async insertList(ownerId, list) {
      allow();
      if (free && changesListAppearance(list))
        throw new TastikApiError(402, { error: "subscription_required" });
      tables.lists = [...tables.lists, { ...list, ownerId }];
      if (free) {
        tables.v4ActiveLists = [...tables.v4ActiveLists, { accountId: ownerId, listId: list.id }];
      }
    },
    async updateList(list, converted) {
      allow();
      const stored = tables.lists.find(({ id }) => id === list.id);
      if (free && stored && changesListAppearance(list, stored))
        throw new TastikApiError(402, { error: "subscription_required" });
      tables.lists = tables.lists.map((row) => (row.id === list.id ? { ...row, ...list } : row));
      if (!converted) return;
      saveRecords(tables, converted);
      if (!isV4FreeKind(list.kind)) {
        tables.v4ActiveLists = without(tables.v4ActiveLists, new Set([list.id]));
      }
    },
    attachments: async (listId) => attachmentsOf(tables, listId),
    async insertListCopy(ownerId, list, tags, records, listPreferences, attachments) {
      tables.lists = [...tables.lists, { ...list, ownerId }];
      tables.tags = [...tables.tags, ...tags.map((tag) => ({ ...tag, listId: list.id }))];
      tables.items = [
        ...tables.items,
        ...records.map((record, index) => newRow(record, index + 1)),
      ];
      if (listPreferences) await preferences.saveListPreferences(ownerId, list.id, listPreferences);
      tables.attachments = [
        ...tables.attachments,
        ...attachments.map((attachment) => ({ ...attachment, deletedAt: null })),
      ];
    },
    search: async (accountId, text, limit) => searched(tables, allOpened(accountId), text, limit),
    async deleteList(listId) {
      allow();
      deleteLists(tables, new Set([listId]));
    },
    async deleteOwnedBy(ownerId) {
      const others = (row: { accountId: string }) => row.accountId !== ownerId;
      const owned = tables.lists.filter((list) => list.ownerId === ownerId);
      deleteLists(tables, new Set(owned.map(({ id }) => id)));
      tables.members = tables.members.filter(others);
      tables.listPreferences = tables.listPreferences.filter(others);
      tables.accountPreferences.delete(ownerId);
      tables.items = tables.items.map((item) =>
        item.addedBy === ownerId ? { ...item, addedBy: null } : item,
      );
    },
  };
}
