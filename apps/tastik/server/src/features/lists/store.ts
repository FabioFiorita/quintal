import { and, asc, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Item, ItemRecord, List, ListPreferences, ListStore } from "./domain.ts";
import { accountPreferences, items, listPreferences, lists } from "./tables.ts";

type ItemRow = typeof items.$inferSelect;

function toItem(row: ItemRow): Item {
  const base = {
    id: row.id,
    listId: row.listId,
    name: row.name,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
  switch (row.kind) {
    case "simple":
      return { ...base, kind: "simple", done: row.done ?? false };
    case "stepper":
      return {
        ...base,
        kind: "stepper",
        done: row.done ?? false,
        count: row.count ?? 0,
        step: row.step ?? 1,
      };
    case "calculator":
      return { ...base, kind: "calculator", done: row.done ?? false, amount: row.amount ?? 0 };
    case "kanban":
      return { ...base, kind: "kanban", stage: row.stage ?? "todo" };
  }
}

function toRecord(row: ItemRow): ItemRecord {
  const { sequence: _sequence, position: _position, ...record } = row;
  return record;
}

function ownKindValues(item: Item) {
  const base = { name: item.name, updatedAt: item.updatedAt };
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

const listColumns = {
  id: lists.id,
  name: lists.name,
  kind: lists.kind,
  icon: lists.icon,
  color: lists.color,
  hideCheckboxes: lists.hideCheckboxes,
  showTotal: lists.showTotal,
  createdAt: lists.createdAt,
  updatedAt: lists.updatedAt,
};

function listPreferenceValues(accountId: string, listId: string, preferences: ListPreferences) {
  return {
    accountId,
    listId,
    showCompleted: preferences.showCompleted,
    itemSort: preferences.itemSort.by,
    itemSortAscending: preferences.itemSort.ascending,
  };
}

export function listStore(binding: D1Database): ListStore {
  const db = drizzle(binding);

  function updateListRow(list: List) {
    const { id, createdAt: _createdAt, ...values } = list;
    return db.update(lists).set(values).where(eq(lists.id, id));
  }

  function touchList(listId: string, updatedAt: string) {
    return db.update(lists).set({ updatedAt }).where(eq(lists.id, listId));
  }

  async function position(listId: string, before: string | null) {
    const [last] = await db
      .select({ position: max(items.position) })
      .from(items)
      .where(eq(items.listId, listId));
    if (before === null) return (last?.position ?? 0) + 1;
    const ordered = await db
      .select({ id: items.id, position: items.position })
      .from(items)
      .where(eq(items.listId, listId))
      .orderBy(asc(items.position), asc(items.sequence));
    const index = ordered.findIndex((entry) => entry.id === before);
    const next = ordered[index]?.position ?? (last?.position ?? 0) + 1;
    const previous = ordered[index - 1]?.position ?? next - 1;
    return (previous + next) / 2;
  }

  return {
    async lists(ownerId) {
      return db
        .select({
          ...listColumns,
          itemCount: sql<number>`count(${items.id})`,
          doneCount: sql<number>`coalesce(sum(case when ${items.kind} = 'kanban' then ${items.stage} = 'done' else ${items.done} end), 0)`,
        })
        .from(lists)
        .leftJoin(items, eq(items.listId, lists.id))
        .where(eq(lists.ownerId, ownerId))
        .groupBy(lists.sequence)
        .orderBy(desc(lists.createdAt), desc(lists.sequence));
    },
    async list(ownerId, listId) {
      const [list] = await db
        .select(listColumns)
        .from(lists)
        .where(and(eq(lists.ownerId, ownerId), eq(lists.id, listId)));
      return list;
    },
    async items(listId) {
      const rows = await db
        .select()
        .from(items)
        .where(eq(items.listId, listId))
        .orderBy(asc(items.position), asc(items.sequence));
      return rows.map(toItem);
    },
    async countLists(ownerId) {
      const [row] = await db
        .select({ total: count() })
        .from(lists)
        .where(eq(lists.ownerId, ownerId));
      return row?.total ?? 0;
    },
    async countItems(listId) {
      const [row] = await db.select({ total: count() }).from(items).where(eq(items.listId, listId));
      return row?.total ?? 0;
    },
    async listIdTaken(listId) {
      const [row] = await db.select({ id: lists.id }).from(lists).where(eq(lists.id, listId));
      return row !== undefined;
    },
    async itemIdTaken(itemId) {
      const [row] = await db.select({ id: items.id }).from(items).where(eq(items.id, itemId));
      return row !== undefined;
    },
    async insertList(ownerId, list: List) {
      await db.insert(lists).values({ ...list, ownerId });
    },
    async updateList(list) {
      await updateListRow(list);
    },
    async itemRecords(listId) {
      const rows = await db
        .select()
        .from(items)
        .where(eq(items.listId, listId))
        .orderBy(asc(items.position), asc(items.sequence));
      return rows.map(toRecord);
    },
    async changeListKind(list, records) {
      await db.batch([
        updateListRow(list),
        ...records.map(({ id, ...record }) => db.update(items).set(record).where(eq(items.id, id))),
      ]);
    },
    async insertListCopy(ownerId, list, records, preferences) {
      await db.batch([
        db.insert(lists).values({ ...list, ownerId }),
        ...records.map((record, index) =>
          db.insert(items).values({ ...record, position: index + 1 }),
        ),
        ...(preferences
          ? [db.insert(listPreferences).values(listPreferenceValues(ownerId, list.id, preferences))]
          : []),
      ]);
    },
    async listPreferences(accountId, listId) {
      const [row] = await db
        .select()
        .from(listPreferences)
        .where(and(eq(listPreferences.accountId, accountId), eq(listPreferences.listId, listId)));
      return (
        row && {
          showCompleted: row.showCompleted,
          itemSort: { by: row.itemSort, ascending: row.itemSortAscending },
        }
      );
    },
    async saveListPreferences(accountId, listId, preferences) {
      const values = listPreferenceValues(accountId, listId, preferences);
      await db
        .insert(listPreferences)
        .values(values)
        .onConflictDoUpdate({
          target: [listPreferences.accountId, listPreferences.listId],
          set: values,
        });
    },
    async accountPreferences(accountId) {
      const [row] = await db
        .select()
        .from(accountPreferences)
        .where(eq(accountPreferences.accountId, accountId));
      return (
        row && {
          listSort: { by: row.listSort, ascending: row.listSortAscending },
          lastListId: row.lastListId,
        }
      );
    },
    async saveAccountPreferences(accountId, preferences) {
      const values = {
        accountId,
        listSort: preferences.listSort.by,
        listSortAscending: preferences.listSort.ascending,
        lastListId: preferences.lastListId,
      };
      await db
        .insert(accountPreferences)
        .values(values)
        .onConflictDoUpdate({ target: accountPreferences.accountId, set: values });
    },
    async deleteList(listId) {
      await db.batch([
        db.delete(listPreferences).where(eq(listPreferences.listId, listId)),
        db.delete(items).where(eq(items.listId, listId)),
        db.delete(lists).where(eq(lists.id, listId)),
      ]);
    },
    async deleteOwnedBy(ownerId) {
      const owned = db.select({ id: lists.id }).from(lists).where(eq(lists.ownerId, ownerId));
      await db.batch([
        db.delete(listPreferences).where(inArray(listPreferences.listId, owned)),
        db.delete(listPreferences).where(eq(listPreferences.accountId, ownerId)),
        db.delete(accountPreferences).where(eq(accountPreferences.accountId, ownerId)),
        db.delete(items).where(inArray(items.listId, owned)),
        db.delete(lists).where(eq(lists.ownerId, ownerId)),
      ]);
    },
    async insertItem(item) {
      const at = await position(item.listId, null);
      await db.batch([
        db.insert(items).values({
          ...ownKindValues(item),
          id: item.id,
          listId: item.listId,
          kind: item.kind,
          position: at,
          createdAt: item.createdAt,
        }),
        touchList(item.listId, item.updatedAt),
      ]);
    },
    async updateItem(item) {
      await db.batch([
        db.update(items).set(ownKindValues(item)).where(eq(items.id, item.id)),
        touchList(item.listId, item.updatedAt),
      ]);
    },
    async moveItem(item, before) {
      const at = await position(item.listId, before);
      await db.batch([
        db
          .update(items)
          .set({ ...ownKindValues(item), position: at })
          .where(eq(items.id, item.id)),
        touchList(item.listId, item.updatedAt),
      ]);
    },
    async deleteItem(listId, itemId, updatedAt) {
      await db.batch([
        db.delete(items).where(and(eq(items.listId, listId), eq(items.id, itemId))),
        touchList(listId, updatedAt),
      ]);
    },
  };
}
