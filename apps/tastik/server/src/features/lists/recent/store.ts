import { and, asc, desc, eq, exists, inArray, or } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { listMembers } from "../../sharing/tables.ts";
import { itemOf, type ItemRecord, type RecentList } from "../domain.ts";
import { items, listPreferences, lists } from "../tables.ts";

type ItemRow = typeof items.$inferSelect;

export function toRecord(row: ItemRow): ItemRecord {
  const { sequence: _sequence, position: _position, ...record } = row;
  return record;
}

export const listColumns = {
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

export function accessibleBy(db: DrizzleD1Database, accountId: string) {
  return or(
    eq(lists.ownerId, accountId),
    exists(
      db
        .select({ listId: listMembers.listId })
        .from(listMembers)
        .where(and(eq(listMembers.listId, lists.id), eq(listMembers.accountId, accountId))),
    ),
  );
}

export function itemsOf(rows: ItemRow[]) {
  return rows.map((row) => itemOf(toRecord(row)));
}

export function preferencesOf(row: typeof listPreferences.$inferSelect | undefined) {
  return (
    row && {
      showCompleted: row.showCompleted,
      itemSort: { by: row.itemSort, ascending: row.itemSortAscending },
    }
  );
}

export async function recentLists(
  db: DrizzleD1Database,
  accountId: string,
  limit: number,
): Promise<RecentList[]> {
  const newestFirst = [desc(lists.updatedAt), desc(lists.sequence)];
  const recent = db
    .select({ id: lists.id })
    .from(lists)
    .where(accessibleBy(db, accountId))
    .orderBy(...newestFirst)
    .limit(limit);
  const [listRows, itemRows, preferenceRows] = await db.batch([
    db
      .select({ ...listColumns, ownerId: lists.ownerId })
      .from(lists)
      .where(accessibleBy(db, accountId))
      .orderBy(...newestFirst)
      .limit(limit),
    db
      .select()
      .from(items)
      .where(inArray(items.listId, recent))
      .orderBy(asc(items.position), asc(items.sequence)),
    db.select().from(listPreferences).where(eq(listPreferences.accountId, accountId)),
  ]);
  const itemsByList = Map.groupBy(itemRows, (row) => row.listId);
  return listRows.map(({ ownerId, ...list }) => ({
    list,
    ownerId,
    items: itemsOf(itemsByList.get(list.id) ?? []),
    preferences: preferencesOf(preferenceRows.find((row) => row.listId === list.id)),
  }));
}
