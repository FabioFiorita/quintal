import { limits } from "@capshug/contracts";
import { aiUsageStore, createClaudeModel } from "@quintal/ai/server";
import { perConnection, rateLimits } from "@quintal/api/server";
import { accountStore, socialSignInFromEnv } from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { keepValuesOutOfLogs } from "@quintal/integrations/server";
import { startServerErrorReporting } from "@quintal/integrations/server/posthog";
import { createRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import { createApp } from "./app.ts";
import { capshugAuth } from "./features/accounts/auth.ts";
import { achievementStore } from "./features/achievements/store.ts";
import { rhythmStore } from "./features/rhythm/store.ts";
import { deleteAccountData } from "./features/accounts/delete-account-data.ts";
import { capshugEmail, resendAccountEmails } from "./features/accounts/email.ts";
import { doseStore } from "./features/doses/store.ts";
import { importStore } from "./features/imports/store.ts";
import { medicineStore } from "./features/medicines/store.ts";
import { reminderStore } from "./features/reminders/store.ts";
import { medicineCatalog } from "./integrations/catalog/medicine-catalog.ts";
import { anvisaCatalogStore, rxTermsStore } from "./integrations/catalog/store.ts";
import { expoPush } from "./integrations/push/expo.ts";
import { runCron } from "./jobs.ts";

keepValuesOutOfLogs();

const app = createApp();

function connectRevenueCat(env: Env) {
  return createRevenueCat({
    apiKey: env.REVENUECAT_API_KEY,
    projectId: env.REVENUECAT_PROJECT_ID,
    entitlementId: env.REVENUECAT_ENTITLEMENT_ID,
  });
}

export default {
  fetch(request, env, ctx) {
    const waitUntil = (work: Promise<unknown>) => ctx.waitUntil(work);
    const medicines = medicineStore(env.DB);
    const reminders = reminderStore(env.DB);
    const revenueCat = connectRevenueCat(env);
    const auth = capshugAuth({
      database: accountStore(env.DB),
      secret: env.BETTER_AUTH_SECRET,
      origin: env.ORIGIN,
      sendAccountEmail: resendAccountEmails(env.RESEND_API_KEY),
      deleteAccountData: deleteAccountData(medicines, revenueCat),
      socialSignIn: socialSignInFromEnv(env),
      onDevicesSignedOut: (devices) => reminders.removeSignedOutDevices(devices),
      waitUntil,
    });
    const now = () => new Date().toISOString();
    return app.fetch(request, {
      auth,
      ...rateLimits(env),
      medicines,
      doses: doseStore(env.DB),
      reminders,
      achievements: achievementStore(env.DB),
      rhythm: rhythmStore(env.DB),
      imports: importStore(env.DB),
      push: expoPush({ accessToken: env.EXPO_PUSH_ACCESS_TOKEN }),
      catalog: medicineCatalog(anvisaCatalogStore(env.DB), rxTermsStore(env.DB)),
      allowSearch: perConnection(env.CATALOG_SEARCHES),
      now,
      ai: {
        model: createClaudeModel(env.ANTHROPIC_API_KEY),
        usage: aiUsageStore(env.DB),
        monthlyLimit: limits.aiDraftsPerMonth,
        now,
      },
      accountId: auth.accountId,
      subscriptions: subscriptionStore(env.DB),
      revenueCatWebhookSecret: env.REVENUECAT_WEBHOOK_SECRET,
      revenueCat,
      waitUntil,
      reporting: startServerErrorReporting(env.POSTHOG_KEY, waitUntil),
    });
  },
  async scheduled(controller, env, ctx) {
    await runCron(
      controller.cron,
      {
        db: env.DB,
        push: expoPush({ accessToken: env.EXPO_PUSH_ACCESS_TOKEN }),
        revenueCat: connectRevenueCat(env),
        sendEmail: resendEmail({ apiKey: env.RESEND_API_KEY, from: capshugEmail.from }),
        request: fetch,
        reporting: startServerErrorReporting(env.POSTHOG_KEY, (work) => ctx.waitUntil(work)),
      },
      new Date(controller.scheduledTime).toISOString(),
    );
  },
} satisfies ExportedHandler<Env & { EXPO_PUSH_ACCESS_TOKEN?: string }>;
