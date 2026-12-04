import { accountStore } from "@quintal/auth/server";
import { createApp } from "./app.ts";
import { capshugAuth } from "./features/accounts/auth.ts";
import { resendAccountEmails } from "./features/accounts/email.ts";
import { runDoseJob } from "./features/doses/job.ts";
import { doseStore } from "./features/doses/store.ts";
import { medicineStore } from "./features/medicines/store.ts";

const app = createApp();

export default {
  fetch(request, env) {
    const medicines = medicineStore(env.DB);
    const auth = capshugAuth({
      database: accountStore(env.DB),
      secret: env.BETTER_AUTH_SECRET,
      origin: env.ORIGIN,
      sendAccountEmail: resendAccountEmails(env.RESEND_API_KEY),
      deleteAccountData: (accountId) => medicines.deleteOwnedBy(accountId),
    });
    return app.fetch(request, {
      auth,
      allowAuthAttempt: async (incoming) => {
        const key = incoming.headers.get("cf-connecting-ip") ?? "unknown";
        return (await env.AUTH_ATTEMPTS.limit({ key })).success;
      },
      medicines,
      doses: doseStore(env.DB),
      now: () => new Date().toISOString(),
      accountId: auth.accountId,
      allowChange: async (key) => (await env.CHANGES.limit({ key })).success,
    });
  },
  async scheduled(controller, env) {
    await runDoseJob(
      { store: medicineStore(env.DB), doses: doseStore(env.DB) },
      new Date(controller.scheduledTime).toISOString(),
    );
  },
} satisfies ExportedHandler<Env>;
