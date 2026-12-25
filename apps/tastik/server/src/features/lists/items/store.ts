import type { Item } from "@tastik/contracts";
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { ListsError, type ItemRecord, type ListStore } from "../model.pure.ts";
import { items, lists, tags } from "../tables.ts";
import type { ListWrites } from "../writes/store.ts";
import { itemOf } from "./records.pure.ts";

type ItemRow = typeof items.$inferSelect;

export function toRecord(row: ItemRow): ItemRecord {
  const { sequence: _sequence, position: _position, ...record } = row;
  return record;
}

export function itemsOf(rows: ItemRow[]) {
  return rows.map((row) => itemOf(toRecord(row)));
}

function ownKindValues(item: Item) {
  const base = {
    name: item.name,
    notes: item.notes,
    url: item.url,
    tagId: item.tagId,
    version: item.version,
    updatedAt: item.updatedAt,
  };
  switch (item.kind) {
    case "simple":
      return { ...base, done: item.done };
    case "stepper":
      return { ...base, done: item.done, count: item.count, step: item.step };
    case "calculator":
      return { ...base, done: item.done, count: item.count, amount: item.amount };
    case "kanban":
      return { ...base, stage: item.stage };
  }
}

function newRow(item: Item) {
  return {
    ...ownKindValues(item),
    id: item.id,
    listId: item.listId,
    kind: item.kind,
    addedBy: item.addedBy,
    createdAt: item.createdAt,
  };
}

export function itemsQuery(db: DrizzleD1Database, listId: string) {
  return db
    .select()
    .from(items)
    .where(eq(items.listId, listId))
    .orderBy(asc(items.position), asc(items.sequence));
}

export function itemCountQuery(db: DrizzleD1Database, listId: string) {
  return db.select({ total: count() }).from(items).where(eq(items.listId, listId));
}

export function itemListIdQuery(db: DrizzleD1Database, itemId: string) {
  return db.select({ listId: items.listId }).from(items).where(eq(items.id, itemId));
}

function endOf(listId: string) {
  return sql<number>`(select coalesce(max(${items.position}), 0) + 1 from ${items} where ${items.listId} = ${listId})`;
}

export function itemStore(
  db: DrizzleD1Database,
  { allowed, write, touchList, add }: Pick<ListWrites, "allowed" | "write" | "touchList" | "add">,
) {
  async function positionFor(listId: string, before: string | null) {
    if (before === null) return endOf(listId);
    const ordered = await db
      .select({ id: items.id, position: items.position })
      .from(items)
      .where(eq(items.listId, listId))
      .orderBy(asc(items.position), asc(items.sequence));
    const index = ordered.findIndex((entry) => entry.id === before);
    const next = ordered[index]?.position ?? (ordered.at(-1)?.position ?? 0) + 1;
    const previous = ordered[index - 1]?.position ?? next - 1;
    return (previous + next) / 2;
  }

  return {
    async countItems(listId) {
      const [row] = await itemCountQuery(db, listId);
      return row?.total ?? 0;
    },
    async itemListId(itemId) {
      const [row] = await itemListIdQuery(db, itemId);
      return row?.listId;
    },
    async itemRecords(listId) {
      return (await itemsQuery(db, listId)).map(toRecord);
    },
    async insertItem(item, before) {
      const row = { ...newRow(item), position: await positionFor(item.listId, before) };
      await add(items, row, item.listId, item.updatedAt);
    },
    async insertItems(listId, added, updatedAt) {
      await db.batch([
        touchList(listId, updatedAt),
        ...added.map((item) =>
          db.insert(items).values({ ...newRow(item), position: endOf(listId) }),
        ),
      ]);
    },
    async updateItem({ id, ...record }) {
      await write([
        db
          .update(items)
          .set(record)
          .where(and(eq(items.id, id), allowed)),
        touchList(record.listId, record.updatedAt),
      ]);
    },
    async moveItem(item, before) {
      const position = await positionFor(item.listId, before);
      await write([
        db
          .update(items)
          .set({ ...ownKindValues(item), position })
          .where(and(eq(items.id, item.id), allowed)),
        touchList(item.listId, item.updatedAt),
      ]);
    },
    async undoAddition(listId, expected, updatedAt) {
      const batch = JSON.stringify(expected);
      const unchanged = sql`(select count(distinct i.id) from json_each(${batch}) e
        join items i on i.id = json_extract(e.value, '$.id')
        where i.list_id = ${listId} and i.version = json_extract(e.value, '$.version')
        and i.updated_at = json_extract(e.value, '$.updatedAt')
        and (case when i.kind = 'kanban' then i.stage else i.done end) = json_extract(e.value, '$.state')
        and coalesce(i.count, 1) = coalesce(json_extract(e.value, '$.count'), 1)
        and not exists (select 1 from attachments a where a.item_id = i.id)) = ${expected.length}`;
      const [removed] = await db.batch([
        db
          .delete(items)
          .where(
            and(
              eq(items.listId, listId),
              inArray(
                items.id,
                expected.map((item) => item.id),
              ),
              allowed,
              unchanged,
            ),
          )
          .returning({ id: items.id }),
        db
          .update(lists)
          .set({ updatedAt })
          .where(and(eq(lists.id, listId), sql`changes() > 0`)),
      ]);
      if (removed.length !== expected.length) throw new ListsError("item_changed");
    },
    async editItems(listId, edits, updatedAt) {
      await write([
        touchList(listId, updatedAt),
        ...edits.map(({ id, version, tagId, ...changes }) =>
          db
            .update(items)
            .set({
              ...changes,
              ...(tagId === undefined
                ? {}
                : {
                    tagId: sql`(select ${tags.id} from ${tags} where ${tags.id} = ${tagId} and ${tags.listId} = ${listId})`,
                  }),
              version: version + 1,
            })
            .where(
              and(eq(items.id, id), eq(items.listId, listId), eq(items.version, version), allowed),
            ),
        ),
      ]);
    },
    async applyItemChanges(listId, { updated, deleted, updatedAt }) {
      const removed = sql`${items.id} in (select value from json_each(${JSON.stringify(deleted)}))`;
      await write([
        touchList(listId, updatedAt),
        db.delete(items).where(and(eq(items.listId, listId), removed, allowed)),
        ...updated.map(({ id, ...record }) =>
          db
            .update(items)
            .set(record)
            .where(and(eq(items.id, id), allowed)),
        ),
      ]);
    },
    async deleteItem(listId, itemId, updatedAt) {
      await write([
        db.delete(items).where(and(eq(items.listId, listId), eq(items.id, itemId), allowed)),
        touchList(listId, updatedAt),
      ]);
    },
  } satisfies Partial<ListStore>;
}
