import { fileURLToPath, URL } from "node:url";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "../../../../tooling/migrations/read.ts";

export { workerEnvironments } from "./worker-routes.ts";

interface TestStatement {
  bind(...values: unknown[]): TestStatement;
  first<Row>(): Promise<Row | null>;
  all<Row>(): Promise<{ results: Row[] }>;
}

interface TestDatabase {
  prepare(sql: string): TestStatement;
  batch(statements: TestStatement[]): Promise<unknown>;
}

export async function testDatabase<WorkerEnv extends { DB: TestDatabase }>(fileInServer: string) {
  const platform = await getPlatformProxy<WorkerEnv>({
    configPath: fileURLToPath(new URL("./wrangler.jsonc", fileInServer)),
    persist: false,
    remoteBindings: false,
  });
  const db: TestDatabase = platform.env.DB;
  try {
    for (const migration of await readMigrations(new URL("./migrations/", fileInServer))) {
      const statements = migration.split("--> statement-breakpoint").filter((sql) => sql.trim());
      await db.batch(statements.map((sql) => db.prepare(sql)));
    }
  } catch (error) {
    await platform.dispose();
    throw error;
  }
  return {
    env: platform.env,
    async rowsIn(table: string) {
      const row = await db
        .prepare(`SELECT count(*) AS rows FROM "${table}"`)
        .first<{ rows: number }>();
      return row?.rows ?? 0;
    },
    async clear() {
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
    dispose: platform.dispose,
  };
}

export function testRateLimits() {
  const blocked = { changes: false, authAttempts: false };
  return {
    blocked,
    allowAuthAttempt: async () => !blocked.authAttempts,
    allowChange: async () => !blocked.changes,
    reset() {
      blocked.changes = false;
      blocked.authAttempts = false;
    },
  };
}
