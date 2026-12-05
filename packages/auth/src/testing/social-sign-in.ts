import { describe, expect, test } from "vitest";
import type { AccountClient } from "../client/account.ts";
import type { AccountMail, SocialIdentity } from "../client/adapters/local.ts";
import type { SocialProvider } from "../contracts/schemas.ts";
import type { AccountHarness, AccountMailbox, RejectsWith } from "./account-client.ts";

export interface SocialHarness<Client extends AccountClient> extends AccountHarness<Client> {
  idToken: (provider: SocialProvider, identity: SocialIdentity) => Promise<string>;
  callbackUrl: (provider: SocialProvider) => string;
}

export function testSocialSignIn<Client extends AccountClient>(
  name: string,
  fresh: (mailbox: AccountMailbox) => SocialHarness<Client> | Promise<SocialHarness<Client>>,
  rejectsWith: RejectsWith,
) {
  describe(name, () => {
    async function signedOut() {
      const inbox: AccountMail[] = [];
      const harness = await fresh({ deliver: (mail) => inbox.push(mail) });
      await harness.client.signOut();
      return { ...harness, inbox };
    }

    const relay = {
      subject: "001234.apple-subject",
      email: "x7k2p9q4mz@privaterelay.appleid.com",
      privateEmail: true,
    };
    const google = { subject: "108765432109876543210", email: "ana@example.com", name: "Ana" };

    test("Apple with Hide My Email creates a confirmed account and opens it again", async () => {
      const { client, freshDevice, idToken, inbox, signedInOnly } = await signedOut();
      const session = await client.signInWithIdToken({
        provider: "apple",
        idToken: await idToken("apple", relay),
        name: { given: "Ana", family: "Lima" },
      });
      expect(session.account).toMatchObject({
        email: relay.email,
        name: "Ana Lima",
        emailVerified: true,
        twoFactorEnabled: false,
      });
      expect(await client.session()).toEqual(session);
      await signedInOnly(client);
      expect(inbox).toEqual([]);
      const phone = freshDevice();
      const again = await phone.signInWithIdToken({
        provider: "apple",
        idToken: await idToken("apple", relay),
      });
      expect(again).toEqual(session);
    });

    test("Google creates a confirmed account and opens it again", async () => {
      const { client, freshDevice, idToken, signedInOnly } = await signedOut();
      const session = await client.signInWithIdToken({
        provider: "google",
        idToken: await idToken("google", google),
      });
      expect(session.account).toMatchObject({
        email: google.email,
        name: "Ana",
        emailVerified: true,
      });
      await signedInOnly(client);
      await client.signOut();
      const phone = freshDevice();
      const again = await phone.signInWithIdToken({
        provider: "google",
        idToken: await idToken("google", google),
      });
      expect(again.account.id).toBe(session.account.id);
    });

    test("Google opens the password account with the same confirmed email", async () => {
      const { client, idToken, inbox, openLink } = await signedOut();
      const password = await client.signUp({
        email: google.email,
        password: "correct horse battery",
      });
      const link = inbox.findLast((mail) => mail.kind === "verify_email")?.link ?? "";
      await openLink(link);
      await client.signOut();
      const session = await client.signInWithIdToken({
        provider: "google",
        idToken: await idToken("google", google),
      });
      expect(session.account).toMatchObject({ id: password.account.id, emailVerified: true });
    });

    test("leaves a password account with an unconfirmed email alone", async () => {
      const { client, idToken } = await signedOut();
      await client.signUp({ email: google.email, password: "correct horse battery" });
      await client.signOut();
      await rejectsWith(
        client.signInWithIdToken({
          provider: "google",
          idToken: await idToken("google", google),
        }),
        401,
        "email_taken",
      );
      expect(await client.session()).toBeNull();
    });

    test("refuses a token that doesn't check out", async () => {
      const { client, signedInOnly } = await signedOut();
      await rejectsWith(
        client.signInWithIdToken({ provider: "apple", idToken: "not-a-token" }),
        401,
        "sign_in_expired",
      );
      expect(await client.session()).toBeNull();
      await rejectsWith(signedInOnly(client), 401, "not_signed_in");
    });

    test("an account made with Apple has no password to sign in with", async () => {
      const { client, idToken } = await signedOut();
      await client.signInWithIdToken({ provider: "apple", idToken: await idToken("apple", relay) });
      await client.signOut();
      await rejectsWith(
        client.signIn({ email: relay.email, password: "a-local-password" }),
        401,
        "wrong_email_or_password",
      );
    });

    test.each(["apple", "google"] as const)(
      "starts a %s sign-in in the browser that returns to the app",
      async (provider) => {
        const { client, callbackUrl } = await signedOut();
        const link = new URL(await client.socialSignInLink({ provider, returnTo: "/" }));
        expect(link.searchParams.get("redirect_uri")).toBe(callbackUrl(provider));
        expect(link.searchParams.get("state")).toMatch(/^.+$/);
      },
    );
  });
}
