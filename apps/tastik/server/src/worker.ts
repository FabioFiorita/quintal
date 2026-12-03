import { limits } from "@tastik/contracts";
import { createApp, desktopOrigin } from "./app.ts";
import { createAuth } from "./features/accounts/auth.ts";
import { resendSignInCodes } from "./features/accounts/email.ts";
import { accountStore } from "./features/accounts/store.ts";
import { listStore } from "./features/lists/store.ts";

const app = createApp();
const origin = "https://tastik.fabiofiorita.com";

export default {
  fetch(request, env) {
    const auth = createAuth({
      database: accountStore(env.DB),
      secret: env.BETTER_AUTH_SECRET,
      baseURL: origin,
      trustedOrigins: [origin, desktopOrigin],
      sendSignInCode: resendSignInCodes(env.RESEND_API_KEY),
    });
    return app.fetch(request, {
      auth,
      allowSignInCode: async (incoming) => {
        const key = incoming.headers.get("cf-connecting-ip") ?? "unknown";
        return (await env.SIGN_IN_CODES.limit({ key })).success;
      },
      lists: listStore(env.DB),
      newId: () => crypto.randomUUID(),
      now: () => new Date().toISOString(),
      accountId: auth.accountId,
      allowChange: async (key) => (await env.CHANGES.limit({ key })).success,
      limits,
    });
  },
} satisfies ExportedHandler<Env>;
