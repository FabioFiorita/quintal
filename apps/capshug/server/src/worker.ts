import { limits } from "@capshug/contracts";
import { aiUsageStore, createGeminiModel } from "@quintal/ai/server";
import { rateLimits } from "@quintal/api/server";
import { accountStore, socialSignInFromEnv } from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { createRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import { createApp } from "./app.ts";
import { capshugAuth } from "./features/accounts/auth.ts";
import { achievementStore } from "./features/achievements/store.ts";
import { deleteAccountData } from "./features/accounts/delete-account-data.ts";
import { capshugEmail, resendAccountEmails } from "./features/accounts/email.ts";
import { doseStore } from "./features/doses/store.ts";
import { idleAccountStore } from "./features/idle-accounts/store.ts";
import { importStore } from "./features/imports/store.ts";
import { medicineStore } from "./features/medicines/store.ts";
import { reminderStore } from "./features/reminders/store.ts";
import { anvisaCatalog } from "./integrations/catalog/anvisa.ts";
import { anvisaCatalogStore } from "./integrations/catalog/store.ts";
import { expoPush } from "./integrations/push/expo.ts";
import { runCron } from "./jobs.ts";

const app = createApp();

function connectRevenueCat(env: Env) {
  return createRevenueCat({
    apiKey: env.REVENUECAT_API_KEY,
    projectId: env.REVENUECAT_PROJECT_ID,
    entitlementId: env.REVENUECAT_ENTITLEMENT_ID,
  });
}

function connectAuth(env: Env, revenueCat = connectRevenueCat(env)) {
  return capshugAuth({
    database: accountStore(env.DB),
    secret: env.BETTER_AUTH_SECRET,
    origin: env.ORIGIN,
    sendAccountEmail: resendAccountEmails(env.RESEND_API_KEY),
    deleteAccountData: deleteAccountData(medicineStore(env.DB), revenueCat),
    socialSignIn: socialSignInFromEnv(env),
  });
}

export default {
  fetch(request, env) {
    const medicines = medicineStore(env.DB);
    const revenueCat = connectRevenueCat(env);
    const auth = connectAuth(env, revenueCat);
    const now = () => new Date().toISOString();
    return app.fetch(request, {
      auth,
      ...rateLimits(env),
      medicines,
      doses: doseStore(env.DB),
      reminders: reminderStore(env.DB),
      achievements: achievementStore(env.DB),
      imports: importStore(env.DB),
      idleAccounts: idleAccountStore(env.DB),
      push: expoPush(),
      catalog: anvisaCatalog(anvisaCatalogStore(env.DB)),
      now,
      ai: {
        model: createGeminiModel(env.GEMINI_API_KEY),
        usage: aiUsageStore(env.DB),
        monthlyLimit: limits.aiDraftsPerMonth,
        now,
      },
      accountId: auth.accountId,
      subscriptions: subscriptionStore(env.DB),
      revenueCat,
    });
  },
  async scheduled(controller, env) {
    const revenueCat = connectRevenueCat(env);
    await runCron(
      controller.cron,
      {
        db: env.DB,
        push: expoPush(),
        revenueCat,
        deleteAccount: (accountId) => connectAuth(env, revenueCat).deleteAccount(accountId),
        sendEmail: resendEmail({ apiKey: env.RESEND_API_KEY, from: capshugEmail.from }),
        request: fetch,
      },
      new Date(controller.scheduledTime).toISOString(),
    );
  },
} satisfies ExportedHandler<Env>;
