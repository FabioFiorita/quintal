import type { ListPreferences } from "@tastik/contracts";
import { and, eq } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { ListStore } from "../model.pure.ts";
import { accountPreferences, listPreferences } from "../tables.ts";

export function preferencesOf(row: typeof listPreferences.$inferSelect | undefined) {
  return (
    row && {
      showCompleted: row.showCompleted,
      itemSort: { by: row.itemSort, ascending: row.itemSortAscending },
    }
  );
}

export function listPreferenceValues(
  accountId: string,
  listId: string,
  preferences: ListPreferences,
) {
  return {
    accountId,
    listId,
    showCompleted: preferences.showCompleted,
    itemSort: preferences.itemSort.by,
    itemSortAscending: preferences.itemSort.ascending,
  };
}

export function preferencesQuery(db: DrizzleD1Database, accountId: string, listId: string) {
  return db
    .select()
    .from(listPreferences)
    .where(and(eq(listPreferences.accountId, accountId), eq(listPreferences.listId, listId)));
}

export function preferenceStore(db: DrizzleD1Database) {
  return {
    async listPreferences(accountId, listId) {
      const [row] = await preferencesQuery(db, accountId, listId);
      return preferencesOf(row);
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
  } satisfies Partial<ListStore>;
}
