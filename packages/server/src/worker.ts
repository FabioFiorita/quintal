import { aiUsageStore, createClaudeModel, type AiContext } from "@quintal/ai/server";
import { rateLimits } from "@quintal/api/server";
import {
  accountStore,
  socialSignInFromEnv,
  type AuthOptions,
  type SocialSignInEnv,
} from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { keepValuesOutOfLogs } from "@quintal/integrations/server";
import { startServerErrorReporting } from "@quintal/integrations/server/posthog";
import { createRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import type { ServerAppDependencies } from "./app.ts";
import { runJobs, type JobServices, type ServerJob } from "./jobs.ts";
import { productAccountEmails, productAuth, type ServerProduct } from "./product.ts";

type RateLimiters = Parameters<typeof rateLimits>[0];

export interface ServerEnv extends SocialSignInEnv, RateLimiters {
  DB: JobServices["db"];
  ORIGIN: string;
  BETTER_AUTH_SECRET: string;
  RESEND_API_KEY: string;
  ANTHROPIC_API_KEY: string;
  REVENUECAT_API_KEY: string;
  REVENUECAT_PROJECT_ID: string;
  REVENUECAT_ENTITLEMENT_ID: string;
  REVENUECAT_WEBHOOK_SECRET: string;
  POSTHOG_KEY?: string;
}

export interface ServerServices extends JobServices {
  waitUntil: (work: Promise<unknown>) => void;
}

interface Execution {
  waitUntil(work: Promise<unknown>): void;
}

type AccountData = Pick<AuthOptions, "deleteAccountData" | "onDevicesSignedOut">;

function services(product: ServerProduct, env: ServerEnv, execution: Execution): ServerServices {
  const waitUntil = (work: Promise<unknown>) => execution.waitUntil(work);
  return {
    db: env.DB,
    origin: env.ORIGIN,
    revenueCat: createRevenueCat({
      apiKey: env.REVENUECAT_API_KEY,
      projectId: env.REVENUECAT_PROJECT_ID,
      entitlementId: env.REVENUECAT_ENTITLEMENT_ID,
    }),
    sendEmail: resendEmail({ apiKey: env.RESEND_API_KEY, from: product.emailFrom }),
    reporting: startServerErrorReporting(env.POSTHOG_KEY, waitUntil),
    now: () => new Date().toISOString(),
    waitUntil,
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
      const auth = productAuth(product, {
        database: accountStore(env.DB),
        secret: env.BETTER_AUTH_SECRET,
        origin: env.ORIGIN,
        sendAccountEmail: productAccountEmails(product, shared.sendEmail),
        deleteAccountData: own.deleteAccountData,
        onDevicesSignedOut: own.onDevicesSignedOut,
        socialSignIn: socialSignInFromEnv(env),
        waitUntil: shared.waitUntil,
      });
      return app.fetch(request, {
        ...own,
        ...shared,
        ...rateLimits(env),
        auth,
        accountId: auth.accountId,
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
