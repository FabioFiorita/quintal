import { limits } from "@capshug/contracts";
import { AiError, aiUsageStore, type AiModel } from "@quintal/ai/server";
import { rateLimits } from "@quintal/api/server";
import { accountStore } from "@quintal/auth/server";
import {
  SubscriptionsError,
  subscriptionStore,
  type RevenueCat,
} from "@quintal/subscriptions/server";
import { createApp } from "./app.ts";
import { capshugAuth } from "./features/accounts/auth.ts";
import { achievementStore } from "./features/achievements/store.ts";
import { deleteAccountData } from "./features/accounts/delete-account-data.ts";
import { resendAccountEmails } from "./features/accounts/email.ts";
import { doseStore } from "./features/doses/store.ts";
import { importStore } from "./features/imports/store.ts";
import { medicineStore } from "./features/medicines/store.ts";
import { reminderStore } from "./features/reminders/store.ts";
import { anvisaCatalog } from "./integrations/catalog/anvisa.ts";
import { anvisaCatalogStore } from "./integrations/catalog/store.ts";
import { expoPush } from "./integrations/push/expo.ts";
import { runCron } from "./jobs.ts";

const app = createApp();

const noModelChosen: AiModel = {
  generate: () => Promise.reject(new AiError("ai_failed")),
};

const noRevenueCatProjectYet: RevenueCat = {
  entitlement: notProvisioned,
  subscriptions: notProvisioned,
  portalLink: notProvisioned,
  cancel: notProvisioned,
  deleteCustomer: notProvisioned,
};

function notProvisioned(): Promise<never> {
  return Promise.reject(new SubscriptionsError("subscription_check_failed"));
}

export default {
  fetch(request, env) {
    const medicines = medicineStore(env.DB);
    const auth = capshugAuth({
      database: accountStore(env.DB),
      secret: env.BETTER_AUTH_SECRET,
      origin: env.ORIGIN,
      sendAccountEmail: resendAccountEmails(env.RESEND_API_KEY),
      deleteAccountData: deleteAccountData(medicines, noRevenueCatProjectYet),
    });
    const now = () => new Date().toISOString();
    return app.fetch(request, {
      auth,
      ...rateLimits(env),
      medicines,
      doses: doseStore(env.DB),
      reminders: reminderStore(env.DB),
      achievements: achievementStore(env.DB),
      imports: importStore(env.DB),
      push: expoPush(),
      catalog: anvisaCatalog(anvisaCatalogStore(env.DB)),
      now,
      ai: {
        model: noModelChosen,
        usage: aiUsageStore(env.DB),
        monthlyLimit: limits.aiDraftsPerMonth,
        now,
      },
      accountId: auth.accountId,
      subscriptions: subscriptionStore(env.DB),
      revenueCat: noRevenueCatProjectYet,
    });
  },
  async scheduled(controller, env) {
    await runCron(
      controller.cron,
      { db: env.DB, push: expoPush(), revenueCat: noRevenueCatProjectYet, request: fetch },
      new Date(controller.scheduledTime).toISOString(),
    );
  },
} satisfies ExportedHandler<Env>;
