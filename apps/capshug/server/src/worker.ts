import { accountStore } from "@quintal/auth/server";
import { createApp } from "./app.ts";
import { capshugAuth } from "./features/accounts/auth.ts";
import { resendAccountEmails } from "./features/accounts/email.ts";

const app = createApp();

export default {
  fetch(request, env) {
    return app.fetch(request, {
      auth: capshugAuth({
        database: accountStore(env.DB),
        secret: env.BETTER_AUTH_SECRET,
        origin: env.ORIGIN,
        sendAccountEmail: resendAccountEmails(env.RESEND_API_KEY),
      }),
      allowAuthAttempt: async (incoming) => {
        const key = incoming.headers.get("cf-connecting-ip") ?? "unknown";
        return (await env.AUTH_ATTEMPTS.limit({ key })).success;
      },
    });
  },
} satisfies ExportedHandler<Env>;
