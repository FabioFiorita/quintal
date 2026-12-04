import { fileURLToPath, URL as NodeURL } from "node:url";
import { accountStore, type AccountEmail } from "@quintal/auth/server";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "../../../tooling/migrations/read.ts";
import { createApp } from "./src/app.ts";
import { capshugAuth } from "./src/features/accounts/auth.ts";

export const testOrigin = "http://capshug.test";

export async function createTestApp() {
  const platform = await getPlatformProxy<Env>({
    configPath: fileURLToPath(new NodeURL("./wrangler.jsonc", import.meta.url)),
    persist: false,
    remoteBindings: false,
  });
  const db = platform.env.DB;
  try {
    for (const migration of await readMigrations(new NodeURL("./migrations/", import.meta.url))) {
      const statements = migration.split("--> statement-breakpoint").filter((sql) => sql.trim());
      await db.batch(statements.map((sql) => db.prepare(sql)));
    }

    const sent: AccountEmail[] = [];
    const blocked = { authAttempts: false };
    const app = createApp();
    const dependencies = {
      auth: capshugAuth({
        database: accountStore(db),
        secret: "a-test-secret-that-is-long-enough-for-better-auth",
        origin: testOrigin,
        sendAccountEmail: async (message) => {
          sent.push(message);
        },
      }),
      allowAuthAttempt: async () => !blocked.authAttempts,
    };
    return {
      app,
      blocked,
      lastEmail(email: string, kind: AccountEmail["kind"]) {
        return sent.findLast((message) => message.email === email && message.kind === kind);
      },
      async rowsIn(table: "user" | "session" | "account" | "two_factor") {
        const row = await db
          .prepare(`SELECT count(*) AS rows FROM "${table}"`)
          .first<{ rows: number }>();
        return row?.rows ?? 0;
      },
      async reset() {
        sent.length = 0;
        blocked.authAttempts = false;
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
