import { and, asc, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Item, List, ListStore } from "./domain.ts";
import { items, lists } from "./tables.ts";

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

function itemValues(item: Item) {
  return {
    name: item.name,
    done: item.kind === "kanban" ? null : item.done,
    count: item.kind === "stepper" ? item.count : null,
    step: item.kind === "stepper" ? item.step : null,
    amount: item.kind === "calculator" ? item.amount : null,
    stage: item.kind === "kanban" ? item.stage : null,
    updatedAt: item.updatedAt,
  };
}

const listColumns = {
  id: lists.id,
  name: lists.name,
  kind: lists.kind,
  showTotal: lists.showTotal,
  createdAt: lists.createdAt,
  updatedAt: lists.updatedAt,
};

export function listStore(binding: D1Database): ListStore {
  const db = drizzle(binding);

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
      await db
        .update(lists)
        .set({ name: list.name, showTotal: list.showTotal, updatedAt: list.updatedAt })
        .where(eq(lists.id, list.id));
    },
    async deleteList(listId) {
      await db.batch([
        db.delete(items).where(eq(items.listId, listId)),
        db.delete(lists).where(eq(lists.id, listId)),
      ]);
    },
    async deleteOwnedBy(ownerId) {
      const owned = db.select({ id: lists.id }).from(lists).where(eq(lists.ownerId, ownerId));
      await db.batch([
        db.delete(items).where(inArray(items.listId, owned)),
        db.delete(lists).where(eq(lists.ownerId, ownerId)),
      ]);
    },
    async insertItem(item) {
      const at = await position(item.listId, null);
      await db.batch([
        db.insert(items).values({
          ...itemValues(item),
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
        db.update(items).set(itemValues(item)).where(eq(items.id, item.id)),
        touchList(item.listId, item.updatedAt),
      ]);
    },
    async moveItem(item, before) {
      const at = await position(item.listId, before);
      await db.batch([
        db
          .update(items)
          .set({ ...itemValues(item), position: at })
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
