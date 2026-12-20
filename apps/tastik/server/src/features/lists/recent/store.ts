import { asc, desc, eq, inArray } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { accessibleBy, listColumns } from "../access/store.ts";
import { itemsOf } from "../items/store.ts";
import type { RecentList } from "../model.pure.ts";
import { preferencesOf } from "../preferences/store.ts";
import { items, listPreferences, lists } from "../tables.ts";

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
