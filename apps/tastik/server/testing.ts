import { limits, phoneOrigins } from "@tastik/contracts";
import { testDatabase, testRateLimits } from "@quintal/api/testing";
import { testAccountEmails } from "@quintal/auth/testing";
import { createApp, desktopOrigin } from "./src/app.ts";
import { accountStore, createAuth, type AccountEmail } from "@quintal/auth/server";
import type { ListsDependencies } from "./src/features/lists/routes/shared.ts";
import { deleteAccountData } from "./src/features/accounts/delete-account-data.ts";
import { listStore } from "./src/features/lists/store.ts";
import { createLocalRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";

export const testOrigin = "http://tastik.test";

export async function createTestApp(
  overrides: Partial<Pick<ListsDependencies, "now">> & {
    limits?: () => ListsDependencies["limits"] | undefined;
    onAccountEmail?: (message: AccountEmail) => void;
  } = {},
) {
  const database = await testDatabase<Env>(import.meta.url);
  const db = database.env.DB;
  try {
    const emails = testAccountEmails(overrides.onAccountEmail);
    const rateLimits = testRateLimits();
    const store = createLocalRevenueCat();
    store.subscribeEveryone = true;
    const lists = listStore(db);
    const auth = createAuth({
      issuer: "Tastik",
      database: accountStore(db),
      secret: "a-test-secret-that-is-long-enough-for-better-auth",
      baseURL: testOrigin,
      trustedOrigins: [testOrigin, desktopOrigin, ...phoneOrigins],
      sendAccountEmail: emails.send,
      deleteAccountData: deleteAccountData(lists, store.revenueCat),
    });
    const app = createApp();
    const dependencies = {
      auth,
      allowAuthAttempt: rateLimits.allowAuthAttempt,
      lists,
      now: overrides.now ?? (() => new Date().toISOString()),
      accountId: auth.accountId,
      allowChange: rateLimits.allowChange,
      get limits() {
        return overrides.limits?.() ?? limits;
      },
      subscriptions: subscriptionStore(db),
      revenueCat: store.revenueCat,
    };
    return {
      app,
      blocked: rateLimits.blocked,
      store,
      lastEmail: emails.last,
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
        return database.rowsIn(table);
      },
      async reset() {
        emails.clear();
        rateLimits.reset();
        store.reset();
        store.subscribeEveryone = true;
        await database.clear();
      },
      fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
        app.request(input, init, dependencies),
      dispose: database.dispose,
    };
  } catch (error) {
    await database.dispose();
    throw error;
  }
}
