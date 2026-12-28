import { eq, getTableColumns } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { PreferenceStore } from "./domain.ts";
import { preferences } from "./tables.ts";

export function preferenceStore(binding: D1Database): PreferenceStore {
  const db = drizzle(binding);
  const { accountId: _accountId, ...shown } = getTableColumns(preferences);
  return {
    async read(accountId) {
      const [found] = await db
        .select(shown)
        .from(preferences)
        .where(eq(preferences.accountId, accountId));
      return found;
    },
    async save(accountId, chosen) {
      await db
        .insert(preferences)
        .values({ accountId, ...chosen })
        .onConflictDoUpdate({ target: preferences.accountId, set: chosen });
    },
  };
}
