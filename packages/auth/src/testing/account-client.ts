import { describe, expect, test } from "vitest";
import type { AccountClient, AccountFailureCode } from "../client/account.ts";
import type { AccountEmailKind, AccountMail } from "../client/adapters/local.ts";

export interface AccountHarness<Client extends AccountClient> {
  client: Client;
  openLink: (link: string) => Promise<void>;
  authenticatorCode: (link: string) => Promise<string>;
  freshDevice: () => Client;
  signedInOnly: (client: Client) => Promise<unknown>;
}

export interface AccountMailbox {
  deliver: (mail: AccountMail) => void;
}

export type RejectsWith = (
  promise: Promise<unknown>,
  status: number,
  code: AccountFailureCode,
) => Promise<void>;

export function resetToken(link: string) {
  return new URL(link).pathname.split("/").at(-1) ?? "";
}

export function testAccountClient<Client extends AccountClient>(
  name: string,
  fresh: (mailbox: AccountMailbox) => AccountHarness<Client> | Promise<AccountHarness<Client>>,
  rejectsWith: RejectsWith,
) {
  describe(name, () => {
    async function signedOut() {
      const inbox: AccountMail[] = [];
      const harness = await fresh({ deliver: (mail) => inbox.push(mail) });
      await harness.client.signOut();
      const lastMail = (email: string, kind: AccountEmailKind) =>
        inbox.findLast((mail) => mail.email === email && mail.kind === kind)?.link ?? "";
      return { ...harness, lastMail };
    }

    const ada = { email: "ada@example.com", password: "correct horse battery" };

    test("signs up, signs out, and signs back in with the password", async () => {
      const { client, signedInOnly } = await signedOut();
      expect(await client.session()).toBeNull();
      await rejectsWith(signedInOnly(client), 401, "not_signed_in");
      const session = await client.signUp(ada);
      expect(session.account).toMatchObject({ email: ada.email, emailVerified: false });
      expect(await client.session()).toEqual(session);
      await signedInOnly(client);
      await client.signOut();
      expect(await client.session()).toBeNull();
      await rejectsWith(signedInOnly(client), 401, "not_signed_in");
      expect(await client.signIn(ada)).toEqual(session);
    });

    test("gives the same answer for a wrong password and an unknown email", async () => {
      const { client } = await signedOut();
      await client.signUp(ada);
      await client.signOut();
      await rejectsWith(
        client.signIn({ ...ada, password: "not the password" }),
        401,
        "wrong_email_or_password",
      );
      await rejectsWith(
        client.signIn({ email: "nobody@example.com", password: ada.password }),
        401,
        "wrong_email_or_password",
      );
      expect(await client.session()).toBeNull();
    });

    test("refuses a short password, a taken email and an address that isn't an email", async () => {
      const { client } = await signedOut();
      await rejectsWith(client.signUp({ ...ada, password: "short" }), 400, "invalid_password");
      await rejectsWith(client.signUp({ ...ada, email: "ada" }), 400, "invalid_email");
      await client.signUp(ada);
      await client.signOut();
      await rejectsWith(client.signUp(ada), 422, "email_taken");
    });

    test("verifies the email through the emailed link", async () => {
      const { client, lastMail, openLink } = await signedOut();
      await client.signUp(ada);
      await client.resendVerification();
      await openLink(lastMail(ada.email, "verify_email"));
      expect((await client.session())?.account.emailVerified).toBe(true);
    });

    test("keeps the display name given once, tidied, on every device", async () => {
      const { client, freshDevice } = await signedOut();
      expect((await client.signUp(ada)).account.name).toBe("");
      await rejectsWith(client.changeName({ name: "   " }), 400, "invalid_name");
      await rejectsWith(client.changeName({ name: "a".repeat(61) }), 400, "invalid_name");
      const session = await client.changeName({ name: "  Ada \t Lovelace " });
      expect(session.account.name).toBe("Ada Lovelace");
      expect(await client.session()).toEqual(session);
      const phone = freshDevice();
      expect(await phone.signIn(ada)).toMatchObject({ account: { name: "Ada Lovelace" } });
    });

    test("asks for a sign-in before changing the name", async () => {
      const { client } = await signedOut();
      await rejectsWith(client.changeName({ name: "Ada" }), 401, "not_signed_in");
    });

    test("resets a forgotten password once, and the old password stops working", async () => {
      const { client, lastMail } = await signedOut();
      await client.signUp(ada);
      await client.signOut();
      await client.requestPasswordReset({ email: ada.email });
      await client.requestPasswordReset({ email: "nobody@example.com" });
      expect(lastMail("nobody@example.com", "reset_password")).toBe("");
      const token = resetToken(lastMail(ada.email, "reset_password"));
      await client.resetPassword({ token, password: "a brand new password" });
      await rejectsWith(client.signIn(ada), 401, "wrong_email_or_password");
      await client.signIn({ ...ada, password: "a brand new password" });
      await rejectsWith(
        client.resetPassword({ token, password: "yet another password" }),
        400,
        "invalid_reset_link",
      );
    });

    test("changes the password with the current one, and every device stays signed in", async () => {
      const { client, freshDevice } = await signedOut();
      await client.signUp(ada);
      const phone = freshDevice();
      await phone.signIn(ada);
      const changed = "a brand new password";
      await client.changePassword({ currentPassword: ada.password, newPassword: changed });
      expect(await client.session()).not.toBeNull();
      expect(await phone.session()).not.toBeNull();
      await client.signOut();
      await rejectsWith(client.signIn(ada), 401, "wrong_email_or_password");
      expect(await client.signIn({ ...ada, password: changed })).toMatchObject({
        account: { email: ada.email },
      });
    });

    test("keeps the password when the current one is wrong or the new one is short", async () => {
      const { client } = await signedOut();
      await rejectsWith(
        client.changePassword({
          currentPassword: ada.password,
          newPassword: "a brand new password",
        }),
        401,
        "not_signed_in",
      );
      await client.signUp(ada);
      await rejectsWith(
        client.changePassword({
          currentPassword: "not the password",
          newPassword: "a brand new password",
        }),
        400,
        "wrong_password",
      );
      await rejectsWith(
        client.changePassword({ currentPassword: ada.password, newPassword: "short" }),
        400,
        "invalid_password",
      );
      await client.signOut();
      expect(await client.signIn(ada)).toMatchObject({ account: { email: ada.email } });
    });

    test("lists this device and the others, and signing out the others keeps this one", async () => {
      const { client, freshDevice, signedInOnly } = await signedOut();
      await rejectsWith(client.signedInDevices(), 401, "not_signed_in");
      await client.signUp(ada);
      const phone = freshDevice();
      await phone.signIn(ada);
      const tablet = freshDevice();
      await tablet.signIn(ada);
      const devices = await client.signedInDevices();
      expect(devices).toHaveLength(3);
      expect(devices.filter(({ thisDevice }) => thisDevice)).toHaveLength(1);
      expect(new Set(devices.map(({ id }) => id)).size).toBe(3);
      await client.signOutOtherDevices();
      expect(await client.session()).not.toBeNull();
      await signedInOnly(client);
      expect(await phone.session()).toBeNull();
      expect(await tablet.session()).toBeNull();
      await rejectsWith(signedInOnly(phone), 401, "not_signed_in");
      expect(await client.signedInDevices()).toEqual([
        expect.objectContaining({ thisDevice: true }),
      ]);
    });

    test("lists this device first, then the others from the most recent", async () => {
      const { client, freshDevice } = await signedOut();
      await client.signUp(ada);
      const phone = freshDevice();
      await phone.signIn(ada);
      const tablet = freshDevice();
      await tablet.signIn(ada);
      const [first, ...others] = await client.signedInDevices();
      expect(first?.thisDevice).toBe(true);
      expect(others.map(({ lastActiveAt }) => lastActiveAt)).toEqual(
        others
          .map(({ lastActiveAt }) => lastActiveAt)
          .sort()
          .reverse(),
      );
    });

    test("signs out one other device and leaves the rest signed in", async () => {
      const { client, freshDevice } = await signedOut();
      await client.signUp(ada);
      const phone = freshDevice();
      await phone.signIn(ada);
      const tablet = freshDevice();
      await tablet.signIn(ada);
      const [phoneSession] = (await phone.signedInDevices()).filter(({ thisDevice }) => thisDevice);
      await client.signOutDevice({ id: phoneSession?.id ?? "" });
      expect(await phone.session()).toBeNull();
      expect(await tablet.session()).not.toBeNull();
      expect(await client.session()).not.toBeNull();
      expect(await client.signedInDevices()).toHaveLength(2);
    });

    test("signing out a device of another account changes nothing", async () => {
      const { client, freshDevice } = await signedOut();
      await client.signUp(ada);
      const bob = freshDevice();
      await bob.signUp({ email: "bob@example.com", password: "another good password" });
      const [bobSession] = await bob.signedInDevices();
      await client.signOutDevice({ id: bobSession?.id ?? "" });
      expect(await bob.session()).not.toBeNull();
      expect(await bob.signedInDevices()).toHaveLength(1);
      expect(await client.signedInDevices()).toHaveLength(1);
    });

    test("deleting the account signs out, and the email signs up again as a new account", async () => {
      const { client, signedInOnly } = await signedOut();
      const first = await client.signUp(ada);
      await client.deleteAccount();
      expect(await client.session()).toBeNull();
      await rejectsWith(signedInOnly(client), 401, "not_signed_in");
      await rejectsWith(client.signIn(ada), 401, "wrong_email_or_password");
      const again = await client.signUp(ada);
      expect(again.account.id).not.toBe(first.account.id);
      await signedInOnly(client);
    });

    test("asks for a sign-in before deleting an account", async () => {
      const { client } = await signedOut();
      await rejectsWith(client.deleteAccount(), 401, "not_signed_in");
    });

    async function withTwoFactor() {
      const harness = await signedOut();
      await harness.client.signUp(ada);
      const setup = await harness.client.setUpTwoFactor({ password: ada.password });
      await harness.client.confirmTwoFactor({
        code: await harness.authenticatorCode(setup.authenticatorLink),
      });
      return { ...harness, setup };
    }

    test("turns on two-step sign-in with the password and an authenticator code", async () => {
      const { client, authenticatorCode, signedInOnly } = await signedOut();
      await client.signUp(ada);
      await rejectsWith(
        client.setUpTwoFactor({ password: "not the password" }),
        400,
        "wrong_password",
      );
      const setup = await client.setUpTwoFactor({ password: ada.password });
      expect(setup.authenticatorLink).toMatch(/^otpauth:\/\/totp\//);
      expect(setup.backupCodes).toHaveLength(10);
      expect((await client.session())?.account.twoFactorEnabled).toBe(false);
      await rejectsWith(client.confirmTwoFactor({ code: "000000" }), 401, "wrong_code");
      const session = await client.confirmTwoFactor({
        code: await authenticatorCode(setup.authenticatorLink),
      });
      expect(session.account.twoFactorEnabled).toBe(true);
      expect(await client.session()).toEqual(session);
      await signedInOnly(client);
    });

    test("asks for a code after the password once two-step sign-in is on", async () => {
      const { authenticatorCode, freshDevice, setup, signedInOnly } = await withTwoFactor();
      const phone = freshDevice();
      expect(await phone.signIn(ada)).toEqual({ twoFactorRequired: true });
      expect(await phone.session()).toBeNull();
      await rejectsWith(phone.verifyTwoFactor({ code: "000000" }), 401, "wrong_code");
      const session = await phone.verifyTwoFactor({
        code: await authenticatorCode(setup.authenticatorLink),
      });
      expect(session.account).toMatchObject({ email: ada.email, twoFactorEnabled: true });
      await signedInOnly(phone);
    });

    test("signs in once with each backup code", async () => {
      const { freshDevice, setup } = await withTwoFactor();
      const [backup = ""] = setup.backupCodes;
      const phone = freshDevice();
      await phone.signIn(ada);
      expect((await phone.verifyTwoFactor({ code: backup })).account.email).toBe(ada.email);
      await phone.signOut();
      await phone.signIn(ada);
      await rejectsWith(phone.verifyTwoFactor({ code: backup }), 401, "wrong_code");
    });

    test("turns two-step sign-in off with the password", async () => {
      const { client, freshDevice } = await withTwoFactor();
      await rejectsWith(
        client.turnOffTwoFactor({ password: "not the password" }),
        400,
        "wrong_password",
      );
      await client.turnOffTwoFactor({ password: ada.password });
      expect((await client.session())?.account.twoFactorEnabled).toBe(false);
      expect(await freshDevice().signIn(ada)).toMatchObject({ account: { email: ada.email } });
    });
  });
}
