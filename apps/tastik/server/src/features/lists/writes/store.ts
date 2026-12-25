import { SubscriptionsError } from "@quintal/subscriptions/server";
import {
  changesListAppearance,
  isV4FreeKind,
  type ItemRecord,
  listKinds,
  type ListPreferences,
  type Tag,
  v4FreeLimits,
} from "@tastik/contracts";
import { and, count, eq, getTableColumns, is, SQL, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { SQLiteTable, SQLiteInsertValue } from "drizzle-orm/sqlite-core";
import type { ListRecord } from "../model.pure.ts";
import { listPreferenceValues } from "../preferences/store.ts";
import { items, listPreferences, lists, tags } from "../tables.ts";
import { nameKey } from "../tags/store.ts";
import { v4ActiveLists } from "../../imports/tables.ts";

export interface FreeEdit {
  accountId: string;
  listId?: string;
  reducing: boolean;
}

function freeEditAllowed({ accountId, listId, reducing }: FreeEdit, adding?: "item" | "tag") {
  const active = sql`select list_id from v4_active_lists where account_id = ${accountId}`;
  const selected =
    listId === undefined
      ? sql`(select count(*) from (${active})) < ${v4FreeLimits.lists}`
      : sql`exists (select 1 from lists where id = ${listId} and owner_id = ${accountId}
         and kind in ${listKinds.filter(isV4FreeKind)} and id in (${active}))`;
  const itemLimit = v4FreeLimits.items - Number(adding === "item");
  const tagLimit = v4FreeLimits.tags - Number(adding === "tag");
  return and(
    sql`exists (select 1 from v4_imports where account_id = ${accountId} and lists_count > 0)`,
    selected,
    reducing
      ? undefined
      : sql`not exists (select 1 from items where list_id in (${active}) limit 1 offset ${itemLimit})`,
    reducing || !listId
      ? undefined
      : sql`not exists (select 1 from tags where list_id = ${listId} limit 1 offset ${tagLimit})`,
  )!;
}

function insertWhen(table: SQLiteTable, values: Record<string, unknown>, condition: SQL) {
  const fields = Object.entries(getTableColumns(table)).map(([key, column]) => {
    const value = values[key] === undefined ? (column.default ?? null) : values[key];
    return is(value, SQL) ? value : sql.param(value, column);
  });
  return sql`select ${sql.join(fields, sql`, `)} where ${condition}`;
}

export async function ownedLists(db: DrizzleD1Database, ownerId: string) {
  const [row] = await db.select({ total: count() }).from(lists).where(eq(lists.ownerId, ownerId));
  return row?.total ?? 0;
}

export function listInserts(
  db: DrizzleD1Database,
  ownerId: string,
  saved: { list: ListRecord; tags: Tag[]; records: ItemRecord[]; preferences?: ListPreferences },
) {
  const { list, preferences } = saved;
  return [
    db.insert(lists).values({ ...list, ownerId }),
    ...saved.tags.map((tag) =>
      db.insert(tags).values({ ...tag, listId: list.id, nameKey: nameKey(tag.name) }),
    ),
    ...saved.records.map((record, index) =>
      db.insert(items).values({ ...record, position: index + 1 }),
    ),
    ...(preferences
      ? [db.insert(listPreferences).values(listPreferenceValues(ownerId, list.id, preferences))]
      : []),
  ] as const;
}

export function listWrites(db: DrizzleD1Database, free?: FreeEdit) {
  const allowed = free && freeEditAllowed(free);

  function check(condition: SQL) {
    return db
      .select({ ok: sql<number>`1` })
      .from(sql`(select 1)`)
      .where(condition);
  }

  async function write(
    statements: [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]],
    when = allowed,
  ) {
    if (!when) {
      await db.batch(statements);
      return;
    }
    const [rows] = await db.batch([check(when), ...statements]);
    if (!rows.length) throw new SubscriptionsError("subscription_required");
  }

  async function verifyOwner(edit: FreeEdit) {
    if (!(await check(freeEditAllowed(edit))).length)
      throw new SubscriptionsError("subscription_required");
  }

  async function insertList(ownerId: string, list: ListRecord) {
    const row = { ...list, ownerId };
    if (!allowed) {
      await db.insert(lists).values(row);
      return;
    }
    if (changesListAppearance(list)) throw new SubscriptionsError("subscription_required");
    await write([
      db.insert(lists).select(insertWhen(lists, row, allowed)),
      db.insert(v4ActiveLists).select(sql`select null, ${ownerId}, ${list.id} where ${allowed}`),
    ]);
  }

  async function updateList(list: ListRecord, converted?: ItemRecord[]) {
    const { id, createdAt: _createdAt, ...values } = list;
    const when =
      allowed &&
      and(
        allowed,
        sql`exists (select 1 from lists where id = ${id} and icon = ${list.icon} and color = ${list.color})`,
      );
    await write(
      [
        db
          .update(lists)
          .set(values)
          .where(and(eq(lists.id, id), when)),
        ...(converted ?? []).map(({ id: itemId, ...record }) =>
          db
            .update(items)
            .set(record)
            .where(and(eq(items.id, itemId), when)),
        ),
        ...(converted && !isV4FreeKind(list.kind)
          ? [db.delete(v4ActiveLists).where(eq(v4ActiveLists.listId, id))]
          : []),
      ],
      when,
    );
  }

  function touchList(listId: string, updatedAt: string, when = allowed) {
    return db
      .update(lists)
      .set({ updatedAt })
      .where(and(eq(lists.id, listId), when));
  }

  async function add<T extends typeof items | typeof tags>(
    table: T,
    row: SQLiteInsertValue<T>,
    listId: string,
    updatedAt: string,
  ) {
    const when = free && freeEditAllowed(free, table === items ? "item" : "tag");
    await write(
      [
        touchList(listId, updatedAt, when),
        when ? db.insert(table).select(insertWhen(table, row, when)) : db.insert(table).values(row),
      ],
      when,
    );
  }

  return { allowed, write, verifyOwner, insertList, updateList, touchList, add };
}

export type ListWrites = ReturnType<typeof listWrites>;
