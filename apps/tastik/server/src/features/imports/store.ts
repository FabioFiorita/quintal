import { isV4FreeKind, listKinds, v4InitialLists } from "@tastik/contracts";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { ImportStore } from "./domain.ts";
import { lists } from "../lists/tables.ts";
import { listInserts, ownedLists } from "../lists/writes/store.ts";
import { v4ActiveLists, v4Imports } from "./tables.ts";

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
    async activeLists(accountId) {
      const rows = await db
        .select({ id: v4ActiveLists.listId })
        .from(v4ActiveLists)
        .where(eq(v4ActiveLists.accountId, accountId))
        .orderBy(v4ActiveLists.sequence);
      return rows.map(({ id }) => id);
    },
    async setActiveLists(accountId, listIds) {
      const owned = db
        .select({ total: count() })
        .from(lists)
        .where(
          and(
            eq(lists.ownerId, accountId),
            inArray(lists.id, listIds),
            inArray(lists.kind, listKinds.filter(isV4FreeKind)),
          ),
        );
      const valid = sql`(${owned}) = ${listIds.length}`;
      const [[result]] = await db.batch([
        owned,
        db.delete(v4ActiveLists).where(and(eq(v4ActiveLists.accountId, accountId), valid)),
        ...listIds.map((id) =>
          db.insert(v4ActiveLists).select(sql`select null, ${accountId}, ${id} where ${valid}`),
        ),
      ]);
      return result?.total === listIds.length;
    },
    async countLists(ownerId) {
      return ownedLists(db, ownerId);
    },
    async saveImport(accountId, imported, importedLists) {
      const active = v4InitialLists(
        importedLists.map(({ list, archived }) => ({
          id: list.id,
          kind: list.kind,
          archived,
        })),
      );
      try {
        await db.batch([
          db.insert(v4Imports).values({ accountId, ...imported }),
          ...importedLists.flatMap((imported) => listInserts(db, accountId, imported)),
          ...active.map((listId) => db.insert(v4ActiveLists).values({ accountId, listId })),
        ]);
        return "saved";
      } catch (error) {
        if (await receipt(accountId)) return "already_imported";
        throw error;
      }
    },
  };
}
