import { fileURLToPath, URL as NodeURL } from "node:url";
import { limits } from "@tastik/contracts";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "./scripts/migrations.ts";
import { createApp, desktopOrigin } from "./src/app.ts";
import { createAuth } from "./src/features/accounts/auth.ts";
import type { AccountEmail } from "./src/features/accounts/email.ts";
import { accountStore } from "./src/features/accounts/store.ts";
import type { ListsDependencies } from "./src/features/lists/routes/shared.ts";
import { listStore } from "./src/features/lists/store.ts";
import { SubscriptionsError } from "./src/features/subscriptions/domain.ts";
import { subscriptionStore } from "./src/features/subscriptions/store.ts";

export const testOrigin = "http://tastik.test";

export async function createTestApp(
  overrides: Partial<Pick<ListsDependencies, "now">> & {
    limits?: () => ListsDependencies["limits"] | undefined;
    onAccountEmail?: (message: AccountEmail) => void;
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

    const sent: AccountEmail[] = [];
    const blocked = { changes: false, authAttempts: false };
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
      sendAccountEmail: async (message) => {
        sent.push(message);
        overrides.onAccountEmail?.(message);
      },
      deleteAccountData: (accountId) => lists.deleteOwnedBy(accountId),
    });
    const app = createApp();
    const dependencies = {
      auth,
      allowAuthAttempt: async () => !blocked.authAttempts,
      lists,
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
      lastEmail(email: string, kind: AccountEmail["kind"]) {
        return sent.findLast((message) => message.email === email && message.kind === kind);
      },
      async rowsIn(
        table:
          | "lists"
          | "items"
          | "list_preferences"
          | "account_preferences"
          | "session"
          | "user"
          | "subscriptions",
      ) {
        const row = await db
          .prepare(`SELECT count(*) AS rows FROM "${table}"`)
          .first<{ rows: number }>();
        return row?.rows ?? 0;
      },
      async reset() {
        sent.length = 0;
        blocked.changes = false;
        blocked.authAttempts = false;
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

function base32Bytes(text: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = text
    .replace(/=+$/, "")
    .toUpperCase()
    .split("")
    .map((letter) => alphabet.indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  return Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) => Number.parseInt(byte, 2));
}

export async function authenticatorCode(link: string, at = Date.now()) {
  const secret = new URL(link).searchParams.get("secret") ?? "";
  const key = await crypto.subtle.importKey(
    "raw",
    base32Bytes(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const counter = new DataView(new ArrayBuffer(8));
  counter.setBigUint64(0, BigInt(Math.floor(at / 30_000)));
  const hash = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter.buffer));
  const offset = (hash.at(-1) ?? 0) & 0xf;
  const value = new DataView(hash.buffer).getUint32(offset) & 0x7fffffff;
  return String(value % 1_000_000).padStart(6, "0");
}
