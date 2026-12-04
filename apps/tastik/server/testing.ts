import { limits, phoneOrigins } from "@tastik/contracts";
import { testDatabase, testRateLimits } from "@quintal/api/testing";
import { testAccountEmails } from "@quintal/auth/testing";
import { createApp, desktopOrigin } from "./src/app.ts";
import { accountStore, createAuth, type AccountEmail } from "@quintal/auth/server";
import type { ListsDependencies } from "./src/features/lists/routes/shared.ts";
import { deleteAccountData } from "./src/features/accounts/delete-account-data.ts";
import { listStore } from "./src/features/lists/store.ts";
import { localListRooms } from "./src/features/live/local-rooms.ts";
import type { InvitationEmail } from "./src/features/sharing/domain.ts";
import { invitationEmails } from "./src/features/sharing/email.ts";
import { sharingStore } from "./src/features/sharing/store.ts";
import type { Email } from "@quintal/email";
import { createLocalRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";

export const testOrigin = "http://tastik.test";

export const testSecret = "a-test-secret-that-is-long-enough-for-better-auth";

export async function createTestApp(
  overrides: Partial<Pick<ListsDependencies, "now">> & {
    limits?: () => ListsDependencies["limits"] | undefined;
    onAccountEmail?: (message: AccountEmail) => void;
  } = {},
) {
  const database = await testDatabase<Env>(import.meta.url);
  const db = database.env.DB;
  try {
    const emails = testAccountEmails(overrides.onAccountEmail);
    const rateLimits = testRateLimits();
    const store = createLocalRevenueCat();
    store.subscribeEveryone = true;
    const lists = listStore(db);
    const now = overrides.now ?? (() => new Date().toISOString());
    const live = localListRooms({ store: lists, liveSecret: testSecret, now });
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
      deleteAccountData: deleteAccountData(lists, store.revenueCat),
    });
    const app = createApp();
    const dependencies = {
      auth,
      allowAuthAttempt: rateLimits.allowAuthAttempt,
      lists,
      sharing: sharingStore(db),
      sendInvitation,
      now,
      accountId: auth.accountId,
      allowChange: rateLimits.allowChange,
      get limits() {
        return overrides.limits?.() ?? limits;
      },
      subscriptions: subscriptionStore(db),
      revenueCat: store.revenueCat,
      rooms: live.rooms,
      liveSecret: testSecret,
    };
    return {
      app,
      blocked: rateLimits.blocked,
      store,
      lists,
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
          | "list_invitations",
      ) {
        return database.rowsIn(table);
      },
      async reset() {
        emails.clear();
        invitations.length = 0;
        live.events.length = 0;
        live.clear();
        rateLimits.reset();
        store.reset();
        store.subscribeEveryone = true;
        await database.clear();
      },
      fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
        app.request(input, init, dependencies),
      dispose: database.dispose,
    };
  } catch (error) {
    await database.dispose();
    throw error;
  }
}
