import { fileURLToPath, URL } from "node:url";
import { readMigrations } from "../../../../tooling/migrations/read.ts";
import { inProcessD1 } from "./d1.ts";

export { workerEnvironments } from "./worker-routes.ts";

export function emptyTestDatabase<Database>() {
  const { db, close } = inProcessD1();
  return {
    db: db as Database,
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
    dispose: async () => close(),
    async migrate(statements: readonly string[]) {
      if (statements.length > 0) await db.batch(statements.map((sql) => db.prepare(sql)));
    },
  };
}

export async function testDatabase<Database>(fileInServer: string) {
  const database = emptyTestDatabase<Database>();
  try {
    for (const migration of await readMigrations(new URL("./migrations/", fileInServer))) {
      await database.migrate(
        migration.split("--> statement-breakpoint").filter((sql) => sql.trim()),
      );
    }
  } catch (error) {
    await database.dispose();
    throw error;
  }
  return database;
}

export async function testWorkerBindings<WorkerEnv>(fileInServer: string) {
  const { getPlatformProxy } = await import("wrangler");
  const platform = await getPlatformProxy<WorkerEnv>({
    configPath: fileURLToPath(new URL("./wrangler.jsonc", fileInServer)),
    persist: false,
    remoteBindings: false,
  });
  return { env: platform.env, dispose: platform.dispose };
}

export function bucketInNode<Bucket extends object>(bucket: Bucket): Bucket {
  return new Proxy(bucket, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property);
      if (typeof value !== "function") return value;
      if (property !== "put") return value.bind(target);
      return async (key: string, body: unknown, ...rest: unknown[]) => {
        const sent = body instanceof ReadableStream ? await new Response(body).arrayBuffer() : body;
        return value.call(target, key, sent, ...rest);
      };
    },
  });
}

export function testRateLimits() {
  const blocked = { changes: false, authAttempts: false, searches: false };
  return {
    blocked,
    allowAuthAttempt: async () => !blocked.authAttempts,
    allowChange: async () => !blocked.changes,
    allowSearch: async () => !blocked.searches,
    reset() {
      blocked.changes = false;
      blocked.authAttempts = false;
      blocked.searches = false;
    },
  };
}
