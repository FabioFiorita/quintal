import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { testDatabase, testRateLimits } from "@quintal/api/testing";
import { testAccountEmails } from "../testing/account-emails.ts";
import { createAuth, type SocialSignInOptions } from "./auth.ts";
import type { AccountEmail } from "./email.ts";
import type { AuthDependencies } from "./routes/auth.ts";
import { authTestApp } from "./routes/testing.ts";
import { accountStore } from "./store.ts";

export const testOrigin = "http://auth.test";
export const testPhoneOrigin = "quintal-test://";

export const testSocialProviders = {
  apple: {
    clientId: "test.quintal.web",
    clientSecret: "apple-test-secret",
    appBundleIdentifier: "test.quintal.app",
  },
  google: {
    clientId: "quintal-test.apps.googleusercontent.com",
    clientSecret: "google-test-secret",
  },
} satisfies SocialSignInOptions;

async function authDatabaseFiles() {
  const folder = new URL(`../../.wrangler/test-database/${crypto.randomUUID()}/`, import.meta.url);
  const tables = fileURLToPath(new URL("./tables.ts", import.meta.url));
  const schema = execFileSync(
    "drizzle-kit",
    ["export", "--dialect", "sqlite", "--schema", tables],
    {
      encoding: "utf8",
    },
  );
  const statements = schema.split(/;\s*\n/).filter((sql) => sql.trim());
  await mkdir(new URL("migrations/", folder), { recursive: true });
  await writeFile(
    new URL("migrations/0000_auth.sql", folder),
    statements.join(";\n--> statement-breakpoint\n"),
  );
  await writeFile(
    new URL("wrangler.jsonc", folder),
    JSON.stringify({
      name: "auth-test",
      compatibility_date: "2026-11-29",
      d1_databases: [{ binding: "DB", database_name: "auth-test", database_id: "local" }],
    }),
  );
  return folder;
}

export async function createAuthTestServer({
  onAccountEmail,
}: { onAccountEmail?: (message: AccountEmail) => void } = {}) {
  const folder = await authDatabaseFiles();
  const database = await testDatabase<{ DB: Parameters<typeof accountStore>[0] }>(folder.href);
  const emails = testAccountEmails(onAccountEmail);
  const rateLimits = testRateLimits();
  const auth = createAuth({
    issuer: "Example",
    database: accountStore(database.env.DB),
    secret: "a-test-secret-that-is-long-enough-for-better-auth",
    baseURL: testOrigin,
    trustedOrigins: [testOrigin, testPhoneOrigin],
    sendAccountEmail: emails.send,
    deleteAccountData: async () => {},
    socialSignIn: testSocialProviders,
  });
  const app = authTestApp();
  const dependencies: AuthDependencies = { auth, allowAuthAttempt: rateLimits.allowAuthAttempt };
  return {
    blocked: rateLimits.blocked,
    lastEmail: emails.last,
    rowsIn: (table: "user" | "session" | "account") => database.rowsIn(table),
    async reset() {
      emails.clear();
      rateLimits.reset();
      await database.clear();
    },
    fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
      app.request(input, init, dependencies),
    async dispose() {
      await database.dispose();
      await rm(folder, { recursive: true, force: true });
    },
  };
}
