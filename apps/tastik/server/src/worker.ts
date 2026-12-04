import { limits, phoneOrigins } from "@tastik/contracts";
import { createApp, desktopOrigin } from "./app.ts";
import { accountStore, createAuth } from "@quintal/auth/server";
import { createRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import { deleteAccountData } from "./features/accounts/delete-account-data.ts";
import { resendAccountEmails } from "./features/accounts/email.ts";
import { listStore } from "./features/lists/store.ts";

const app = createApp();

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === "/") {
      return Response.redirect(`${env.ORIGIN}/app/`, 302);
    }
    const origin = env.ORIGIN;
    const lists = listStore(env.DB);
    const revenueCat = createRevenueCat({
      apiKey: env.REVENUECAT_API_KEY,
      projectId: env.REVENUECAT_PROJECT_ID,
      entitlementId: env.REVENUECAT_ENTITLEMENT_ID,
    });
    const auth = createAuth({
      issuer: "Tastik",
      database: accountStore(env.DB),
      secret: env.BETTER_AUTH_SECRET,
      baseURL: origin,
      trustedOrigins: [origin, desktopOrigin, ...phoneOrigins],
      sendAccountEmail: resendAccountEmails(env.RESEND_API_KEY),
      deleteAccountData: deleteAccountData(lists, revenueCat),
    });
    return app.fetch(request, {
      auth,
      allowAuthAttempt: async (incoming) => {
        const key = incoming.headers.get("cf-connecting-ip") ?? "unknown";
        return (await env.AUTH_ATTEMPTS.limit({ key })).success;
      },
      lists,
      now: () => new Date().toISOString(),
      accountId: auth.accountId,
      allowChange: async (key) => (await env.CHANGES.limit({ key })).success,
      limits,
      subscriptions: subscriptionStore(env.DB),
      revenueCat,
    });
  },
} satisfies ExportedHandler<Env>;
