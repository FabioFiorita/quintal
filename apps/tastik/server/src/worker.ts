import { limits } from "@tastik/contracts";
import { createApp, desktopOrigin } from "./app.ts";
import { createAuth } from "./features/accounts/auth.ts";
import { resendSignInCodes } from "./features/accounts/email.ts";
import { accountStore } from "./features/accounts/store.ts";
import { listStore } from "./features/lists/store.ts";
import { revenueCatEntitlement } from "./features/subscriptions/revenuecat.ts";
import { subscriptionStore } from "./features/subscriptions/store.ts";

const app = createApp();

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === "/") {
      return Response.redirect(`${env.ORIGIN}/app/`, 302);
    }
    const origin = env.ORIGIN;
    const lists = listStore(env.DB);
    const auth = createAuth({
      database: accountStore(env.DB),
      secret: env.BETTER_AUTH_SECRET,
      baseURL: origin,
      trustedOrigins: [origin, desktopOrigin],
      sendSignInCode: resendSignInCodes(env.RESEND_API_KEY),
      deleteAccountData: (accountId) => lists.deleteOwnedBy(accountId),
    });
    return app.fetch(request, {
      auth,
      allowSignInCode: async (incoming) => {
        const key = incoming.headers.get("cf-connecting-ip") ?? "unknown";
        return (await env.SIGN_IN_CODES.limit({ key })).success;
      },
      lists,
      newId: () => crypto.randomUUID(),
      now: () => new Date().toISOString(),
      accountId: auth.accountId,
      allowChange: async (key) => (await env.CHANGES.limit({ key })).success,
      limits,
      subscriptions: subscriptionStore(env.DB),
      entitlement: revenueCatEntitlement({
        apiKey: env.REVENUECAT_API_KEY,
        projectId: env.REVENUECAT_PROJECT_ID,
        entitlementId: env.REVENUECAT_ENTITLEMENT_ID,
      }),
    });
  },
} satisfies ExportedHandler<Env>;
