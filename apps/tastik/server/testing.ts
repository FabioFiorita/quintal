import { fileURLToPath, URL as NodeURL } from "node:url";
import { limits } from "@tastik/contracts";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "./scripts/migrations.ts";
import { createApp } from "./src/app.ts";
import type { ListsDependencies } from "./src/features/lists/routes/shared.ts";
import { listStore } from "./src/features/lists/store.ts";

export const testAccount = "account-1";
export const accountHeader = "x-test-account";

export async function createTestApp(
  overrides: Partial<Pick<ListsDependencies, "newId" | "now">> & {
    limits?: () => ListsDependencies["limits"] | undefined;
  } = {},
) {
  const platform = await getPlatformProxy<Env>({
    configPath: fileURLToPath(new NodeURL("./wrangler.jsonc", import.meta.url)),
    persist: false,
    remoteBindings: false,
  });
  const db = platform.env.DB;
  try {
    for (const migration of await readMigrations()) {
      const statements = migration.split("--> statement-breakpoint").filter((sql) => sql.trim());
      await db.batch(statements.map((sql) => db.prepare(sql)));
    }

    const app = createApp();
    const dependencies: ListsDependencies = {
      lists: listStore(db),
      newId: overrides.newId ?? (() => crypto.randomUUID()),
      now: overrides.now ?? (() => new Date().toISOString()),
      accountId: async (request) => {
        const account = request.headers.get(accountHeader);
        return account === null ? testAccount : account || null;
      },
      get limits() {
        return overrides.limits?.() ?? limits;
      },
    };
    return {
      app,
      async reset() {
        const { results } = await db
          .prepare("PRAGMA table_list")
          .all<{ schema: string; name: string; type: string }>();
        const deletes = results
          .filter(
            ({ schema, name, type }) =>
              schema === "main" &&
              (type === "table" || type === "virtual") &&
              !/^(?:sqlite_|_cf_|d1_migrations$)/i.test(name),
          )
          .map(({ name }) => db.prepare(`DELETE FROM "${name.replaceAll('"', '""')}"`));
        if (deletes.length > 0) {
          await db.batch([db.prepare("PRAGMA defer_foreign_keys = ON"), ...deletes]);
        }
      },
      fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
        app.request(input, init, dependencies),
      dispose: platform.dispose,
    };
  } catch (error) {
    await platform.dispose();
    throw error;
  }
}
