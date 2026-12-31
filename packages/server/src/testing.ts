import {
  aiUsageStore,
  createLocalAiModel,
  type AiContext,
  type LocalAnswer,
} from "@quintal/ai/server";
import type { AppVersionFile } from "@quintal/api/contracts";
import { testRateLimits, type testDatabase } from "@quintal/api/testing";
import {
  accountStore,
  type AccountEmail,
  type AuthOptions,
  type SocialSignInOptions,
} from "@quintal/auth/server";
import { testAccountEmails } from "@quintal/auth/testing";
import type { Email } from "@quintal/email";
import { createLocalServerErrorReporting } from "@quintal/integrations/server/local";
import { createLocalRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import type { AccountAppDependencies, ServerAppDependencies } from "./app.ts";
import { runJobs, type JobServices, type ServerJob } from "./jobs.ts";
import { productAuth, type AccountProduct, type ServerProduct } from "./product.ts";
import type { AccountServices, ServerServices } from "./worker.ts";

export const testSecret = "a-test-secret-that-is-long-enough-for-better-auth";

export interface TestServerOverrides {
  origin?: string;
  now?: () => string;
  onAccountEmail?: (message: AccountEmail) => void;
  socialSignIn?: SocialSignInOptions;
  appVersion?: AppVersionFile;
  answerAi?: LocalAnswer;
}

type TestDatabase<Database> = Awaited<ReturnType<typeof testDatabase<Database>>>;

type AccountData = Pick<AuthOptions, "deleteAccountData" | "onDevicesSignedOut">;

function testAccounts<Database extends JobServices["db"]>(
  product: AccountProduct,
  database: TestDatabase<Database>,
  origin: string,
  overrides: TestServerOverrides,
) {
  const { db } = database;
  const accountMail: AccountEmail[] = [];
  const accountEmails = testAccountEmails((message) => {
    accountMail.push(message);
    overrides.onAccountEmail?.(message);
  });
  const sent: Email[] = [];
  const rateLimits = testRateLimits();
  const errors = createLocalServerErrorReporting(() => {});
  const pending: Promise<unknown>[] = [];
  const flushBackground = () => Promise.all(pending.splice(0));
  const services: AccountServices = {
    db,
    origin,
    sendEmail: async (email) => void sent.push(email),
    reporting: errors.reporting,
    now: overrides.now ?? (() => new Date().toISOString()),
    waitUntil: (work) => void pending.push(work),
  };
  return {
    services,
    rateLimits,
    signIn: ({ deleteAccountData, onDevicesSignedOut }: AccountData) => {
      const auth = productAuth(product, {
        database: accountStore(db),
        secret: testSecret,
        origin,
        sendAccountEmail: accountEmails.send,
        deleteAccountData,
        onDevicesSignedOut,
        socialSignIn: overrides.socialSignIn,
      });
      return {
        auth,
        accountId: auth.accountId,
        allowAuthAttempt: rateLimits.allowAuthAttempt,
        allowChange: rateLimits.allowChange,
      };
    },
    server: {
      db,
      origin,
      blocked: rateLimits.blocked,
      errorReports: errors.read,
      lastEmail: accountEmails.last,
      emailsTo: (address: string) => sent.filter((email) => email.to === address),
      sent: () => ({ accountEmails: accountMail, emails: sent, errorReports: errors.read() }),
      rowsIn: (table: string) => database.rowsIn(table),
      flushBackground,
      async reset() {
        await flushBackground();
        accountEmails.clear();
        accountMail.length = 0;
        sent.length = 0;
        rateLimits.reset();
        await database.clear();
      },
      async dispose() {
        await flushBackground();
        await database.dispose();
      },
    },
  };
}

type SignedIn = ReturnType<ReturnType<typeof testAccounts>["signIn"]>;

export function testAccountServer<Database extends JobServices["db"], Own extends AccountData>(
  product: AccountProduct,
  {
    database,
    origin,
    app,
    own,
    overrides = {},
  }: {
    database: TestDatabase<Database>;
    origin: string;
    app: {
      request: (
        input: RequestInfo | URL,
        init: RequestInit | undefined,
        env: Own & AccountServices & AccountAppDependencies & SignedIn,
      ) => Response | Promise<Response>;
    };
    own: Own;
    overrides?: TestServerOverrides;
  },
) {
  const { services, signIn, server } = testAccounts(product, database, origin, overrides);
  const bindings = { ...own, ...services, ...signIn(own) };
  return {
    ...server,
    fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
      app.request(input, init, bindings),
  };
}

export function testServer<Database extends JobServices["db"], Own extends AccountData>(
  product: ServerProduct,
  {
    database,
    origin,
    overrides,
    createApp,
    dependencies,
    aiRequestsPerMonth = () => product.aiRequestsPerMonth,
  }: {
    database: TestDatabase<Database>;
    origin: string;
    overrides: TestServerOverrides;
    createApp: (options: { appVersion?: AppVersionFile }) => {
      request: (
        input: RequestInfo | URL,
        init: RequestInit | undefined,
        env: Own & ServerServices & ServerAppDependencies & { ai: AiContext },
      ) => Response | Promise<Response>;
    };
    dependencies: (
      services: ServerServices & { rateLimits: ReturnType<typeof testRateLimits> },
    ) => Own;
    aiRequestsPerMonth?: () => number;
  },
) {
  const accounts = testAccounts(product, database, origin, overrides);
  const { rateLimits, server } = accounts;
  const store = createLocalRevenueCat();
  store.subscribeEveryone = true;
  const ai = createLocalAiModel(overrides.answerAi);
  const services: ServerServices = { ...accounts.services, revenueCat: store.revenueCat };
  const own = dependencies({ ...services, rateLimits });
  const signedIn = accounts.signIn(own);
  const bindings = () => ({
    ...own,
    ...services,
    ...signedIn,
    subscriptions: subscriptionStore(database.db),
    revenueCatWebhookSecret: "test-webhook-secret",
    ai: {
      model: ai.model,
      usage: aiUsageStore(database.db),
      monthlyLimit: aiRequestsPerMonth(),
      now: services.now,
    },
  });
  const app = createApp({ appVersion: overrides.appVersion });
  return {
    ...server,
    services,
    store,
    ai,
    fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
      app.request(input, init, bindings()),
    fetchWith: async (
      changes: Partial<ReturnType<typeof bindings>>,
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => app.request(input, init, { ...bindings(), ...changes }),
    runJobs: (jobs: readonly ServerJob[], changes: Partial<ServerServices> = {}) =>
      runJobs(product, jobs, { cron: "* * * * *", ...services, ...changes }),
    async reset() {
      await server.reset();
      ai.reset();
      store.reset();
      store.subscribeEveryone = true;
    },
  };
}
