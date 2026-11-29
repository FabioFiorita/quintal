import { fileURLToPath, URL as NodeURL } from "node:url";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "./scripts/migrations.ts";
import { createApp } from "./src/app.ts";
import type { GreetingDependencies } from "./src/features/greetings/routes.ts";
import { greetingStore } from "./src/features/greetings/store.ts";

export async function createTestApp(
  overrides: Partial<Pick<GreetingDependencies, "newId" | "now">> = {},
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
    const dependencies = {
      greetings: greetingStore(db),
      newId: overrides.newId ?? (() => crypto.randomUUID()),
      now: overrides.now ?? (() => new Date().toISOString()),
    };
    return {
      app,
      async reset() {
        await db.prepare("DELETE FROM greetings").run();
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
