import { aiUsageStore, createLocalAiModel, type AiContext } from "@quintal/ai/server";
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
import type { ServerAppDependencies } from "./app.ts";
import { runJobs, type JobServices, type ServerJob } from "./jobs.ts";
import { productAuth, type ServerProduct } from "./product.ts";
import type { ServerServices } from "./worker.ts";

export const testSecret = "a-test-secret-that-is-long-enough-for-better-auth";

export interface TestServerOverrides {
  now?: () => string;
  onAccountEmail?: (message: AccountEmail) => void;
  socialSignIn?: SocialSignInOptions;
  appVersion?: AppVersionFile;
}

type TestDatabase<Database> = Awaited<ReturnType<typeof testDatabase<Database>>>;

type AccountData = Pick<AuthOptions, "deleteAccountData" | "onDevicesSignedOut">;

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
  const { db } = database;
  const accountEmails = testAccountEmails(overrides.onAccountEmail);
  const sent: Email[] = [];
  const rateLimits = testRateLimits();
  const store = createLocalRevenueCat();
  store.subscribeEveryone = true;
  const ai = createLocalAiModel();
  const errors = createLocalServerErrorReporting(() => {});
  const pending: Promise<unknown>[] = [];
  const flushBackground = () => Promise.all(pending.splice(0));
  const services: ServerServices = {
    db,
    origin,
    revenueCat: store.revenueCat,
    sendEmail: async (email) => void sent.push(email),
    reporting: errors.reporting,
    now: overrides.now ?? (() => new Date().toISOString()),
    waitUntil: (work) => void pending.push(work),
  };
  const own = dependencies({ ...services, rateLimits });
  const auth = productAuth(product, {
    database: accountStore(db),
    secret: testSecret,
    origin,
    sendAccountEmail: accountEmails.send,
    deleteAccountData: own.deleteAccountData,
    onDevicesSignedOut: own.onDevicesSignedOut,
    socialSignIn: overrides.socialSignIn,
  });
  const bindings = () => ({
    ...own,
    ...services,
    auth,
    accountId: auth.accountId,
    allowAuthAttempt: rateLimits.allowAuthAttempt,
    allowChange: rateLimits.allowChange,
    subscriptions: subscriptionStore(db),
    revenueCatWebhookSecret: "test-webhook-secret",
    ai: {
      model: ai.model,
      usage: aiUsageStore(db),
      monthlyLimit: aiRequestsPerMonth(),
      now: services.now,
    },
  });
  const app = createApp({ appVersion: overrides.appVersion });
  return {
    db,
    origin,
    services,
    store,
    ai,
    blocked: rateLimits.blocked,
    errorReports: errors.read,
    lastEmail: accountEmails.last,
    emailsTo: (address: string) => sent.filter((email) => email.to === address),
    rowsIn: (table: string) => database.rowsIn(table),
    flushBackground,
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
      await flushBackground();
      accountEmails.clear();
      sent.length = 0;
      rateLimits.reset();
      ai.reset();
      store.reset();
      store.subscribeEveryone = true;
      await database.clear();
    },
    async dispose() {
      await flushBackground();
      await database.dispose();
    },
  };
}
