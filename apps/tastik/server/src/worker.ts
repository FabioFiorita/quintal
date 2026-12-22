import { aiUsageStore, createClaudeModel } from "@quintal/ai/server";
import { rateLimits } from "@quintal/api/server";
import { limits, liveSocket, phoneOrigins } from "@tastik/contracts";
import { createApp, desktopOrigin } from "./app.ts";
import { accountStore, createAuth, socialSignInFromEnv } from "@quintal/auth/server";
import { resendEmail } from "@quintal/email";
import { keepValuesOutOfLogs, runReportedJob } from "@quintal/integrations/server";
import { startServerErrorReporting } from "@quintal/integrations/server/posthog";
import {
  createRevenueCat,
  remindTrialsEnding,
  subscriptionStore,
  trialReminderStore,
} from "@quintal/subscriptions/server";
import { customerDeletionStore } from "./features/accounts/store.ts";
import {
  deleteAccountData,
  retryCustomerDeletions,
} from "./features/accounts/delete-account-data.ts";
import {
  resendAccountEmails,
  tastikDesktopSignIn,
  tastikEmail,
  tastikEmailConfirmed,
  tastikTrialEnding,
} from "./features/accounts/email.ts";
import { importStore } from "./features/imports/store.ts";
import { listStore } from "./features/lists/store.ts";
import { durableListRooms } from "./features/live/room.ts";
import { openLiveSocket } from "./features/live/socket.ts";
import { resendInvitationEmails } from "./features/sharing/email.ts";
import { sharingStore } from "./features/sharing/store.ts";
import { r2Files } from "./features/attachments/files.ts";
import { cloudflareThumbnails } from "./features/attachments/thumbnails.ts";
import { attachmentStore } from "./features/attachments/store.ts";
import { removeDeletedFiles } from "./features/attachments/job.ts";
import { removeExpiredAccess } from "./features/assistants/job.ts";
import { assistantStore } from "./features/assistants/store.ts";

export { ListRoom } from "./features/live/room.ts";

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
    const { pathname } = new URL(request.url);
    if (pathname === "/") {
      return Response.redirect(`${env.ORIGIN}/app/`, 302);
    }
    const origin = env.ORIGIN;
    const lists = listStore(env.DB);
    const rooms = durableListRooms(env.LIST_ROOMS, (work) => ctx.waitUntil(work));
    const now = () => new Date().toISOString();
    if (pathname === liveSocket.path) {
      return openLiveSocket(request, {
        store: lists,
        liveSecret: env.BETTER_AUTH_SECRET,
        now,
        rooms,
      });
    }
    const revenueCat = connectRevenueCat(env);
    const auth = createAuth({
      issuer: "Tastik",
      database: accountStore(env.DB),
      secret: env.BETTER_AUTH_SECRET,
      baseURL: origin,
      trustedOrigins: [origin, desktopOrigin, ...phoneOrigins],
      sendAccountEmail: resendAccountEmails(env.RESEND_API_KEY),
      emailConfirmedPage: tastikEmailConfirmed,
      deleteAccountData: deleteAccountData(lists, revenueCat, customerDeletionStore(env.DB)),
      socialSignIn: socialSignInFromEnv(env),
      desktopSignIn: tastikDesktopSignIn,
      waitUntil: (work) => ctx.waitUntil(work),
    });
    return app.fetch(request, {
      auth,
      ...rateLimits(env),
      lists,
      imports: importStore(env.DB),
      sharing: sharingStore(env.DB),
      sendInvitation: resendInvitationEmails(env.RESEND_API_KEY, origin),
      attachments: attachmentStore(env.DB),
      thumbnails: cloudflareThumbnails(env.IMAGES),
      files: r2Files(env.FILES),
      now,
      rooms,
      liveSecret: env.BETTER_AUTH_SECRET,
      accountId: auth.accountId,
      limits,
      subscriptions: subscriptionStore(env.DB),
      revenueCatWebhookSecret: env.REVENUECAT_WEBHOOK_SECRET,
      revenueCat,
      ai: { model: createClaudeModel(env.ANTHROPIC_API_KEY), usage: aiUsageStore(env.DB) },
      assistants: assistantStore(env.DB),
      origin,
      reporting: startServerErrorReporting(env.POSTHOG_KEY, (work) => ctx.waitUntil(work)),
    });
  },
  async scheduled(controller, env, ctx) {
    const reporting = startServerErrorReporting(env.POSTHOG_KEY, (work) => ctx.waitUntil(work));
    const jobs = await Promise.allSettled([
      runReportedJob(reporting, "customer-deletions", () =>
        retryCustomerDeletions(customerDeletionStore(env.DB), connectRevenueCat(env)),
      ),
      runReportedJob(reporting, "deleted-files", () =>
        removeDeletedFiles({ store: attachmentStore(env.DB), files: r2Files(env.FILES) }),
      ),
      runReportedJob(reporting, "expired-access", () =>
        removeExpiredAccess({
          store: assistantStore(env.DB),
          now: () => new Date().toISOString(),
        }),
      ),
      runReportedJob(reporting, "trial-reminders", () =>
        remindTrialsEnding({
          store: trialReminderStore(env.DB),
          revenueCat: connectRevenueCat(env),
          send: resendEmail({ apiKey: env.RESEND_API_KEY, from: tastikEmail.from }),
          email: tastikTrialEnding(env.ORIGIN),
          now: new Date(controller.scheduledTime).toISOString(),
        }),
      ),
    ]);
    const failed = jobs.find((job) => job.status === "rejected");
    if (failed) throw failed.reason;
  },
} satisfies ExportedHandler<Env>;
