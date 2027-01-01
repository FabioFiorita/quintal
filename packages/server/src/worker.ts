import { aiUsageStore, createClaudeModel, type AiContext } from "@quintal/ai/server";
import { rateLimits } from "@quintal/api/server";
import {
  accountStore,
  socialSignInFromEnv,
  type AuthOptions,
  type SocialSignInEnv,
} from "@quintal/auth/server";
import { emailFromEnv, type EmailEnv } from "@quintal/email";
import { keepValuesOutOfLogs, runReportedJob } from "@quintal/integrations/server";
import { startServerErrorReporting } from "@quintal/integrations/server/posthog";
import { createRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import type { AccountAppDependencies, ServerAppDependencies } from "./app.ts";
import { runJobs, type JobServices, type ServerJob } from "./jobs.ts";
import {
  productAccountEmails,
  productAuth,
  type AccountProduct,
  type ServerProduct,
} from "./product.ts";

type RateLimiters = Parameters<typeof rateLimits>[0];

export interface AccountEnv extends EmailEnv, SocialSignInEnv, RateLimiters {
  DB: JobServices["db"];
  ORIGIN: string;
  BETTER_AUTH_SECRET: string;
  POSTHOG_KEY?: string;
}

export interface ServerEnv extends AccountEnv {
  ANTHROPIC_API_KEY: string;
  REVENUECAT_API_KEY: string;
  REVENUECAT_PROJECT_ID: string;
  REVENUECAT_ENTITLEMENT_ID: string;
  REVENUECAT_WEBHOOK_SECRET: string;
}

export interface AccountServices extends Omit<JobServices, "revenueCat"> {
  waitUntil: (work: Promise<unknown>) => void;
}

export interface ServerServices extends AccountServices, JobServices {}

interface Execution {
  waitUntil(work: Promise<unknown>): void;
}

type AccountData = Pick<AuthOptions, "deleteAccountData" | "onDevicesSignedOut">;

type AccountDependencies = AccountServices &
  AccountAppDependencies &
  ReturnType<typeof rateLimits> & { accountId: (request: Request) => Promise<string | null> };

function accountServices(
  product: AccountProduct,
  env: AccountEnv,
  execution: Execution,
): AccountServices {
  const waitUntil = (work: Promise<unknown>) => execution.waitUntil(work);
  return {
    db: env.DB,
    origin: env.ORIGIN,
    sendEmail: emailFromEnv(env, product.emailFrom),
    reporting: startServerErrorReporting(env.POSTHOG_KEY, waitUntil),
    now: () => new Date().toISOString(),
    waitUntil,
  };
}

function accountDependencies<Services extends AccountServices>(
  product: AccountProduct,
  env: AccountEnv,
  services: Services,
  { deleteAccountData, onDevicesSignedOut }: AccountData,
) {
  const sendAccountEmail = productAccountEmails(product, services.sendEmail);
  const auth = productAuth(product, {
    database: accountStore(env.DB),
    secret: env.BETTER_AUTH_SECRET,
    origin: env.ORIGIN,
    sendAccountEmail: (message) =>
      runReportedJob(services.reporting, message.kind, () => sendAccountEmail(message)),
    deleteAccountData,
    onDevicesSignedOut,
    socialSignIn: socialSignInFromEnv(env),
    waitUntil: services.waitUntil,
  });
  return { ...services, ...rateLimits(env), auth, accountId: auth.accountId };
}

export function accountWorker<Env extends AccountEnv, Own extends AccountData>(
  product: AccountProduct,
  {
    app,
    dependencies,
  }: {
    app: {
      fetch: (request: Request, env: Own & AccountDependencies) => Response | Promise<Response>;
    };
    dependencies: (env: Env) => Own;
  },
) {
  keepValuesOutOfLogs();
  return {
    fetch(request: Request, env: Env, execution: Execution) {
      const own = dependencies(env);
      const services = accountServices(product, env, execution);
      return app.fetch(request, { ...own, ...accountDependencies(product, env, services, own) });
    },
  };
}

function services(product: ServerProduct, env: ServerEnv, execution: Execution): ServerServices {
  return {
    ...accountServices(product, env, execution),
    revenueCat: createRevenueCat({
      apiKey: env.REVENUECAT_API_KEY,
      projectId: env.REVENUECAT_PROJECT_ID,
      entitlementId: env.REVENUECAT_ENTITLEMENT_ID,
    }),
  };
}

export function productWorker<Env extends ServerEnv, Own extends AccountData>(
  product: ServerProduct,
  {
    app,
    dependencies,
    jobs,
  }: {
    app: {
      fetch: (
        request: Request,
        env: Own & ServerServices & ServerAppDependencies & { ai: AiContext },
      ) => Response | Promise<Response>;
    };
    dependencies: (env: Env, services: ServerServices) => Own;
    jobs: (env: Env, services: ServerServices) => readonly ServerJob[];
  },
) {
  keepValuesOutOfLogs();
  return {
    fetch(request: Request, env: Env, execution: Execution) {
      const shared = services(product, env, execution);
      const own = dependencies(env, shared);
      return app.fetch(request, {
        ...own,
        ...accountDependencies(product, env, shared, own),
        subscriptions: subscriptionStore(env.DB),
        revenueCatWebhookSecret: env.REVENUECAT_WEBHOOK_SECRET,
        ai: {
          model: createClaudeModel(env.ANTHROPIC_API_KEY),
          usage: aiUsageStore(env.DB),
          monthlyLimit: product.aiRequestsPerMonth,
          now: shared.now,
        },
      });
    },
    async scheduled(
      { cron, scheduledTime }: { cron: string; scheduledTime: number },
      env: Env,
      execution: Execution,
    ) {
      const at = new Date(scheduledTime).toISOString();
      const shared = { ...services(product, env, execution), now: () => at };
      await runJobs(product, jobs(env, shared), { cron, ...shared });
    },
  };
}
