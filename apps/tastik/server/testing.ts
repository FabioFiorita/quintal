import type { AppVersionFile } from "@quintal/api/contracts";
import { createLocalServerErrorReporting } from "@quintal/integrations/server/local";
import { limits, phoneOrigins } from "@tastik/contracts";
import { testDatabase, testRateLimits, testWorkerBindings } from "@quintal/api/testing";
import { testAccountEmails } from "@quintal/auth/testing";
import { createApp, desktopOrigin } from "./src/app.ts";
import {
  accountStore,
  createAuth,
  type AccountEmail,
  type SocialSignInOptions,
} from "@quintal/auth/server";
import type { ListsDependencies } from "./src/features/lists/routes/shared.ts";
import { customerDeletionStore } from "./src/features/accounts/store.ts";
import {
  deleteAccountData,
  retryCustomerDeletions,
} from "./src/features/accounts/delete-account-data.ts";
import { tastikDesktopSignIn, tastikEmailConfirmed } from "./src/features/accounts/email.ts";
import { importStore } from "./src/features/imports/store.ts";
import { listStore } from "./src/features/lists/store.ts";
import { localListRooms } from "./src/features/live/local-rooms.ts";
import type { InvitationEmail } from "./src/features/sharing/domain.ts";
import { invitationEmails } from "./src/features/sharing/email.ts";
import { sharingStore } from "./src/features/sharing/store.ts";
import type { Email } from "@quintal/email";
import { r2Files } from "./src/features/attachments/files.ts";
import { cloudflareThumbnails } from "./src/features/attachments/thumbnails.ts";
import { attachmentStore } from "./src/features/attachments/store.ts";
import { removeDeletedFiles } from "./src/features/attachments/job.ts";
import { createLocalRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import { aiUsageStore, createLocalAiModel } from "@quintal/ai/server";
import { assistantStore } from "./src/features/assistants/store.ts";
import { removeExpiredAccess } from "./src/features/assistants/job.ts";

export const testOrigin = "http://tastik.test";

function bucketInNode(bucket: R2Bucket): R2Bucket {
  return new Proxy(bucket, {
    get(target, property) {
      if (property !== "put") {
        const value: unknown = Reflect.get(target, property);
        return typeof value === "function" ? value.bind(target) : value;
      }
      return async (key: string, value: unknown, options?: R2PutOptions) =>
        target.put(
          key,
          value instanceof ReadableStream
            ? await new Response(value).arrayBuffer()
            : (value as ArrayBuffer),
          options,
        );
    },
  });
}

function withContentLength(init: RequestInit | undefined): RequestInit | undefined {
  if (!(init?.body instanceof Blob)) return init;
  const headers = new Headers(init.headers);
  if (!headers.has("content-length")) headers.set("content-length", String(init.body.size));
  return { ...init, headers };
}

export const testSecret = "a-test-secret-that-is-long-enough-for-better-auth";

export async function createTestApp(
  overrides: Partial<Pick<ListsDependencies, "now">> & {
    limits?: () => Partial<ListsDependencies["limits"]> | undefined;
    onAccountEmail?: (message: AccountEmail) => void;
    socialSignIn?: SocialSignInOptions;
    appVersion?: AppVersionFile;
  } = {},
) {
  const [database, worker] = await Promise.all([
    testDatabase<D1Database>(import.meta.url),
    testWorkerBindings<Env>(import.meta.url),
  ]);
  const db = database.db;
  const dispose = async () => {
    await Promise.all([database.dispose(), worker.dispose()]);
  };
  try {
    const emails = testAccountEmails(overrides.onAccountEmail);
    const rateLimits = testRateLimits();
    const store = createLocalRevenueCat();
    store.subscribeEveryone = true;
    const lists = listStore(db);
    const now = overrides.now ?? (() => new Date().toISOString());
    const live = localListRooms({ store: lists, liveSecret: testSecret, now });
    const ai = createLocalAiModel();
    const invitations: (Email & Pick<InvitationEmail, "locale">)[] = [];
    const sendInvitation = (message: InvitationEmail) =>
      invitationEmails(async (email) => {
        invitations.push({ ...email, locale: message.locale });
      }, testOrigin)(message);
    const auth = createAuth({
      issuer: "Tastik",
      database: accountStore(db),
      secret: testSecret,
      baseURL: testOrigin,
      trustedOrigins: [testOrigin, desktopOrigin, ...phoneOrigins],
      sendAccountEmail: emails.send,
      emailConfirmedPage: tastikEmailConfirmed,
      deleteAccountData: deleteAccountData(lists, store.revenueCat, customerDeletionStore(db)),
      socialSignIn: overrides.socialSignIn,
      desktopSignIn: tastikDesktopSignIn,
    });
    const app = createApp({ appVersion: overrides.appVersion });
    const errors = createLocalServerErrorReporting(() => {});
    const dependencies = {
      auth,
      allowAuthAttempt: rateLimits.allowAuthAttempt,
      lists,
      imports: importStore(db),
      sharing: sharingStore(db),
      sendInvitation,
      attachments: attachmentStore(db),
      thumbnails: cloudflareThumbnails(worker.env.IMAGES),
      files: r2Files(bucketInNode(worker.env.FILES)),
      now,
      accountId: auth.accountId,
      allowChange: rateLimits.allowChange,
      get limits() {
        return { ...limits, ...overrides.limits?.() };
      },
      subscriptions: subscriptionStore(db),
      revenueCatWebhookSecret: "test-webhook-secret",
      revenueCat: store.revenueCat,
      rooms: live.rooms,
      liveSecret: testSecret,
      ai: { model: ai.model, usage: aiUsageStore(db) },
      assistants: assistantStore(db),
      origin: testOrigin,
      reporting: errors.reporting,
    };
    return {
      app,
      db,
      errorReports: errors.read,
      fetchWith: (
        changes: Partial<typeof dependencies>,
        input: RequestInfo | URL,
        init?: RequestInit,
      ) => app.request(input, init, { ...dependencies, ...changes }),
      blocked: rateLimits.blocked,
      store,
      lists,
      imports: dependencies.imports,
      ai,
      roomEvents: live.events,
      openLiveSocket: live.open,
      lastEmail: emails.last,
      invitationsTo: (email: string) => invitations.filter((message) => message.to === email),
      async rowsIn(
        table:
          | "lists"
          | "items"
          | "list_preferences"
          | "account_preferences"
          | "session"
          | "user"
          | "subscriptions"
          | "list_members"
          | "list_invitations"
          | "attachments"
          | "ai_usage"
          | "v4_imports"
          | "starter_lists"
          | "oauth_clients"
          | "oauth_codes"
          | "assistants"
          | "assistant_tokens"
          | "assistant_uploads",
      ) {
        return database.rowsIn(table);
      },
      async storedFiles() {
        const listed = await worker.env.FILES.list();
        return listed.objects.map((object) => object.key).sort();
      },
      retryCustomerDeletions: () =>
        retryCustomerDeletions(customerDeletionStore(db), store.revenueCat),
      removeDeletedFiles: (options: { perRound?: number } = {}) =>
        removeDeletedFiles({
          store: dependencies.attachments,
          files: dependencies.files,
          ...options,
        }),
      removeExpiredAccess: () => removeExpiredAccess({ store: dependencies.assistants, now }),
      storageUsed: (accountId: string) => dependencies.attachments.storageUsed(accountId),
      async reset() {
        emails.clear();
        invitations.length = 0;
        const stored = await worker.env.FILES.list();
        await worker.env.FILES.delete(stored.objects.map((object) => object.key));
        live.events.length = 0;
        live.clear();
        rateLimits.reset();
        store.reset();
        store.subscribeEveryone = true;
        ai.reset();
        await database.clear();
      },
      fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
        app.request(input, withContentLength(init), dependencies),
      dispose,
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}
