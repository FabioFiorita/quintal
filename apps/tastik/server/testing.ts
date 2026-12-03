import { fileURLToPath, URL as NodeURL } from "node:url";
import { limits } from "@tastik/contracts";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "./scripts/migrations.ts";
import { createApp, desktopOrigin } from "./src/app.ts";
import { createAuth } from "./src/features/accounts/auth.ts";
import type { SignInCodeMessage } from "./src/features/accounts/email.ts";
import { accountStore } from "./src/features/accounts/store.ts";
import type { ListsDependencies } from "./src/features/lists/routes/shared.ts";
import { listStore } from "./src/features/lists/store.ts";
import { SubscriptionsError } from "./src/features/subscriptions/domain.ts";
import { subscriptionStore } from "./src/features/subscriptions/store.ts";

export const testOrigin = "http://tastik.test";

export async function createTestApp(
  overrides: Partial<Pick<ListsDependencies, "newId" | "now">> & {
    limits?: () => ListsDependencies["limits"] | undefined;
    onSignInCode?: (message: SignInCodeMessage) => void;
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

    const sent: SignInCodeMessage[] = [];
    const blocked = { changes: false, signInCodes: false };
    const store = {
      subscribeEveryone: true,
      subscribers: new Map<string, string | null>(),
      unreachable: false,
      checks: 0,
    };
    const lists = listStore(db);
    const auth = createAuth({
      database: accountStore(db),
      secret: "a-test-secret-that-is-long-enough-for-better-auth",
      baseURL: testOrigin,
      trustedOrigins: [testOrigin, desktopOrigin],
      sendSignInCode: async (message) => {
        sent.push(message);
        overrides.onSignInCode?.(message);
      },
      deleteAccountData: (accountId) => lists.deleteOwnedBy(accountId),
    });
    const app = createApp();
    const dependencies = {
      auth,
      allowSignInCode: async () => !blocked.signInCodes,
      lists,
      newId: overrides.newId ?? (() => crypto.randomUUID()),
      now: overrides.now ?? (() => new Date().toISOString()),
      accountId: auth.accountId,
      allowChange: async () => !blocked.changes,
      get limits() {
        return overrides.limits?.() ?? limits;
      },
      subscriptions: subscriptionStore(db),
      entitlement: async (accountId: string) => {
        store.checks += 1;
        if (store.unreachable) throw new SubscriptionsError("subscription_check_failed");
        if (store.subscribers.has(accountId)) {
          return { active: true, expiresAt: store.subscribers.get(accountId) ?? null };
        }
        return { active: store.subscribeEveryone, expiresAt: null };
      },
    };
    return {
      app,
      blocked,
      store,
      lastCode(email: string) {
        return sent.findLast((message) => message.email === email);
      },
      async rowsIn(table: "lists" | "items" | "session" | "user" | "subscriptions") {
        const row = await db
          .prepare(`SELECT count(*) AS rows FROM "${table}"`)
          .first<{ rows: number }>();
        return row?.rows ?? 0;
      },
      async reset() {
        sent.length = 0;
        blocked.changes = false;
        blocked.signInCodes = false;
        store.subscribeEveryone = true;
        store.subscribers.clear();
        store.unreachable = false;
        store.checks = 0;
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
