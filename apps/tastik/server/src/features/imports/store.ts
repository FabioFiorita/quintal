import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { ImportStore } from "./domain.ts";
import { listPreferenceValues, nameKey } from "../lists/store.ts";
import { items, listPreferences, lists, tags } from "../lists/tables.ts";
import { v4Imports } from "./tables.ts";

export function importStore(binding: D1Database): ImportStore {
  const db = drizzle(binding);

  async function receipt(accountId: string) {
    const [row] = await db.select().from(v4Imports).where(eq(v4Imports.accountId, accountId));
    if (!row) return undefined;
    const { accountId: _accountId, ...stored } = row;
    return stored;
  }

  return {
    receipt,
    async countLists(ownerId) {
      const [row] = await db
        .select({ total: count() })
        .from(lists)
        .where(eq(lists.ownerId, ownerId));
      return row?.total ?? 0;
    },
    async saveImport(accountId, imported, importedLists) {
      try {
        await db.batch([
          db.insert(v4Imports).values({ accountId, ...imported }),
          ...importedLists.flatMap(({ list, preferences, tags: listTags, records }) => [
            db.insert(lists).values({ ...list, ownerId: accountId }),
            db
              .insert(listPreferences)
              .values(listPreferenceValues(accountId, list.id, preferences)),
            ...listTags.map((tag) =>
              db.insert(tags).values({ ...tag, listId: list.id, nameKey: nameKey(tag.name) }),
            ),
            ...records.map((record, index) =>
              db.insert(items).values({ ...record, position: index + 1 }),
            ),
          ]),
        ]);
        return "saved";
      } catch (error) {
        if (await receipt(accountId)) return "already_imported";
        throw error;
      }
    },
  };
}
