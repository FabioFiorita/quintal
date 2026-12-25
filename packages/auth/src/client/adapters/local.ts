import { z } from "zod";
import {
  changeNameSchema,
  changePasswordSchema,
  credentialsSchema,
  displayNameSchema,
  emailSchema,
  idTokenSignInSchema,
  passwordCheckSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  signInMethods,
  signOutDeviceSchema,
  socialSignInLinkSchema,
  thisDeviceFirst,
  twoFactorCodeSchema,
  type ChangeName,
  type ChangePassword,
  type Credentials,
  type PasswordCheck,
  type RequestPasswordReset,
  type IdTokenSignIn,
  type ResetPassword,
  type Session,
  type SignInMethod,
  type SignInResult,
  type SignOutDevice,
  type SignedInDevice,
  type SocialProvider,
  type SocialSignInLink,
  type TwoFactorCode,
  type TwoFactorSetup,
} from "../../contracts/schemas.ts";
import type {
  AccountClient,
  AccountFailureCode,
  AccountOperation,
  AccountProduct,
} from "../account.ts";

export type AccountEmailKind = "verify_email" | "reset_password";

export interface AccountMail {
  kind: AccountEmailKind;
  email: string;
  link: string;
}

export interface LocalAccountOptions {
  readonly account?: string | null;
  readonly signedIn?: boolean;
  readonly name?: string;
  readonly newAccountId?: () => string;
  readonly userAgent?: string;
  readonly otherDevices?: readonly { userAgent: string; lastActiveAt: string }[];
  deliverEmail?(mail: AccountMail): void;
}

interface LocalAccountProduct extends AccountProduct {
  readonly origin: string;
}

interface LocalAccount {
  id: string;
  name: string;
  password: string | null;
  identities: string[];
  verified: boolean;
  twoFactor: "off" | "pending" | "on";
  backupCodes: string[];
}

interface LocalSession {
  email: string;
  userAgent: string;
  lastActiveAt: string;
}

export const localPassword = "a-local-password";
const localUserAgent = "Local (Pixel 8; Android 15)";
export const localAuthenticatorCode = "123456";

export interface SocialIdentity {
  subject: string;
  email: string;
  emailVerified?: boolean;
  privateEmail?: boolean;
  name?: string;
}

const issuers: Record<SocialProvider, string> = {
  apple: "https://appleid.apple.com",
  google: "https://accounts.google.com",
};

export function idTokenClaims(
  provider: SocialProvider,
  { subject, email, emailVerified = true, privateEmail = false, name }: SocialIdentity,
  audience: string,
) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const times = { iat: issuedAt, exp: issuedAt + 600 };
  if (provider === "apple") {
    return {
      iss: issuers.apple,
      aud: audience,
      sub: subject,
      email,
      email_verified: String(emailVerified),
      ...(privateEmail ? { is_private_email: "true" } : {}),
      ...times,
    };
  }
  return {
    iss: issuers.google,
    aud: audience,
    sub: subject,
    email,
    email_verified: emailVerified,
    ...(name === undefined ? {} : { name }),
    ...times,
  };
}

const base64url = (text: string) =>
  btoa(String.fromCodePoint(...new TextEncoder().encode(text)))
    .replace(/=+$/, "")
    .replaceAll("+", "-")
    .replaceAll("/", "_");

const fromBase64url = (text: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) =>
      letter.codePointAt(0)!,
    ),
  );

export function localIdToken(provider: SocialProvider, identity: SocialIdentity) {
  const header = base64url(JSON.stringify({ alg: "none", typ: "JWT" }));
  const claims = base64url(JSON.stringify(idTokenClaims(provider, identity, "local")));
  return `${header}.${claims}.`;
}

const readClaims = z.object({
  iss: z.string(),
  sub: z.string(),
  email: z.string(),
  email_verified: z.unknown(),
  name: z.string().catch(""),
});

function localIdTokenClaims(provider: SocialProvider, token: string) {
  try {
    const claims = readClaims.safeParse(JSON.parse(fromBase64url(token.split(".")[1] ?? "")));
    if (!claims.success || claims.data.iss !== issuers[provider]) return null;
    const { sub, email, email_verified, name } = claims.data;
    return {
      subject: sub,
      email: email.toLowerCase(),
      emailVerified: email_verified === true || email_verified === "true",
      name,
    };
  } catch {
    return null;
  }
}

function tidyName(name: string) {
  const parsed = displayNameSchema.safeParse(name);
  return parsed.success ? parsed.data : "";
}

export function localAccount(
  options: LocalAccountOptions,
  product: LocalAccountProduct,
  runNext: (operation: AccountOperation) => Promise<void>,
) {
  const accounts = new Map<string, LocalAccount>();
  const resets = new Map<string, string>();
  const verifications = new Map<string, string>();
  const mail: AccountMail[] = [];
  let created = 0;
  let tokens = 0;
  const newToken = () => `local-token-${(tokens += 1)}`;
  const sessions = new Map<string, LocalSession>();
  let sessionCount = 0;
  const endSessionsOf = (email: string, keep: string | null = null) => {
    for (const [id, stored] of sessions) {
      if (stored.email === email && id !== keep) sessions.delete(id);
    }
  };

  function fail(status: number, code: AccountFailureCode): never {
    throw product.failures.refused(status, { error: code });
  }

  function twoFactorCode(input: TwoFactorCode) {
    const parsed = twoFactorCodeSchema.safeParse(input);
    if (!parsed.success) fail(400, "wrong_code");
    return parsed.data.code.replace(/\s/g, "");
  }

  function credentials(input: Credentials) {
    const email = emailSchema.safeParse(input.email);
    if (!email.success) fail(400, "invalid_email");
    const parsed = credentialsSchema.safeParse({ ...input, email: email.data });
    if (!parsed.success) fail(400, "invalid_password");
    return parsed.data;
  }

  const open = (email: string, password: string | null, verified = false) => {
    created += 1;
    const account: LocalAccount = {
      id: options.newAccountId?.() ?? `local-${created}`,
      name: "",
      password,
      identities: [],
      verified,
      twoFactor: "off",
      backupCodes: [],
    };
    accounts.set(email, account);
    return account;
  };
  const openSession = (
    email: string,
    userAgent: string,
    lastActiveAt = new Date().toISOString(),
  ) => {
    sessionCount += 1;
    const id = `local-session-${sessionCount}`;
    sessions.set(id, { email, userAgent, lastActiveAt });
    return id;
  };
  const session = ({ email, account }: { email: string; account: LocalAccount }): Session => ({
    account: {
      id: account.id,
      email,
      name: account.name,
      emailVerified: account.verified,
      twoFactorEnabled: account.twoFactor === "on",
    },
  });
  const send = (kind: AccountEmailKind, email: string, link: string) => {
    const message = { kind, email, link };
    mail.push(message);
    options.deliverEmail?.(message);
  };
  const methodsOf = (account: LocalAccount): SignInMethod[] =>
    signInMethods.filter((method) =>
      method === "password"
        ? account.password !== null
        : account.identities.some((identity) => identity.startsWith(`${method}:`)),
    );
  const browserSignIn = (input: SocialSignInLink) => {
    const parsed = socialSignInLinkSchema.safeParse(input);
    if (!parsed.success) fail(400, "sign_in_expired");
    const link = new URL(`${product.origin}/local-sign-in/${parsed.data.provider}`);
    link.searchParams.set("state", newToken());
    link.searchParams.set(
      "redirect_uri",
      `${product.origin}/api/auth/callback/${parsed.data.provider}`,
    );
    return link.href;
  };
  const sendVerification = (email: string) => {
    const token = newToken();
    verifications.set(token, email);
    send("verify_email", email, `${product.origin}/api/auth/verify-email?token=${token}`);
  };

  function device(userAgent: string) {
    let signedIn: string | null = null;
    let challenged: string | null = null;
    const start = (email: string) => {
      if (!accounts.has(email)) fail(401, "wrong_email_or_password");
      signedIn = openSession(email, userAgent);
    };
    const current = () => {
      const stored = signedIn === null ? undefined : sessions.get(signedIn);
      const account = stored && accounts.get(stored.email);
      if (!stored || !account) return null;
      return { email: stored.email, account };
    };
    const signedInNow = () => {
      const now = current();
      if (!now) fail(401, "not_signed_in");
      return now;
    };

    const methods: AccountClient = {
      async signUp(input: Credentials) {
        await runNext("signUp");
        const { email, password } = credentials(input);
        if (accounts.has(email)) fail(422, "email_taken");
        open(email, password);
        start(email);
        sendVerification(email);
        return session(current()!);
      },
      async signIn(input: Credentials): Promise<SignInResult> {
        await runNext("signIn");
        const { email, password } = credentials(input);
        const account = accounts.get(email);
        if (!account || account.password !== password) fail(401, "wrong_email_or_password");
        if (account.twoFactor === "on") {
          signedIn = null;
          challenged = email;
          return { twoFactorRequired: true };
        }
        start(email);
        return session(current()!);
      },
      async signInWithIdToken(input: IdTokenSignIn) {
        await runNext("signInWithIdToken");
        const parsed = idTokenSignInSchema.safeParse(input);
        if (!parsed.success) fail(400, "sign_in_expired");
        const { provider, idToken, name } = parsed.data;
        const claims = localIdTokenClaims(provider, idToken);
        if (!claims) fail(401, "sign_in_expired");
        const identity = `${provider}:${claims.subject}`;
        const linked = [...accounts].find(([, account]) => account.identities.includes(identity));
        if (linked) {
          start(linked[0]);
          return session(current()!);
        }
        const existing = accounts.get(claims.email);
        if (existing && !(existing.verified && claims.emailVerified)) fail(401, "email_taken");
        const account = existing ?? open(claims.email, null, claims.emailVerified);
        if (!existing) {
          const given = [name?.given, name?.family].filter(Boolean).join(" ");
          account.name = tidyName(given || claims.name);
          if (!claims.emailVerified) sendVerification(claims.email);
        }
        account.identities.push(identity);
        start(claims.email);
        return session(current()!);
      },
      async socialSignInLink(input: SocialSignInLink) {
        await runNext("socialSignInLink");
        return browserSignIn(input);
      },
      async signInMethods() {
        await runNext("signInMethods");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        return methodsOf(now.account);
      },
      async addSignInMethod(input: IdTokenSignIn) {
        await runNext("addSignInMethod");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        const parsed = idTokenSignInSchema.safeParse(input);
        if (!parsed.success) fail(400, "sign_in_expired");
        const claims = localIdTokenClaims(parsed.data.provider, parsed.data.idToken);
        if (!claims?.emailVerified) fail(401, "sign_in_expired");
        const identity = `${parsed.data.provider}:${claims.subject}`;
        const holder = [...accounts.values()].find(({ identities }) =>
          identities.includes(identity),
        );
        if (holder && holder !== now.account) fail(409, "sign_in_method_taken");
        if (!holder) now.account.identities.push(identity);
        return methodsOf(now.account);
      },
      async addSignInMethodLink(input: SocialSignInLink) {
        await runNext("addSignInMethodLink");
        if (!current()) fail(401, "not_signed_in");
        return browserSignIn(input);
      },
      async verifyTwoFactor(input: TwoFactorCode) {
        await runNext("verifyTwoFactor");
        const account = challenged === null ? undefined : accounts.get(challenged);
        if (challenged === null || !account) fail(401, "sign_in_expired");
        const code = twoFactorCode(input);
        const backup = account.backupCodes.indexOf(code);
        if (code !== localAuthenticatorCode && backup === -1) fail(401, "wrong_code");
        if (backup !== -1) account.backupCodes.splice(backup, 1);
        start(challenged);
        challenged = null;
        return session(current()!);
      },
      async setUpTwoFactor(input: PasswordCheck): Promise<TwoFactorSetup> {
        await runNext("setUpTwoFactor");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        const parsed = passwordCheckSchema.safeParse(input);
        if (!parsed.success || parsed.data.password !== now.account.password) {
          fail(400, "wrong_password");
        }
        now.account.twoFactor = "pending";
        now.account.backupCodes = Array.from(
          { length: 10 },
          (_, index) => `local-backup-${index + 1}`,
        );
        const issuer = encodeURIComponent(product.name);
        return {
          authenticatorLink: `otpauth://totp/${issuer}:${encodeURIComponent(now.email)}?secret=LOCALSECRET&issuer=${issuer}`,
          backupCodes: [...now.account.backupCodes],
        };
      },
      async confirmTwoFactor(input: TwoFactorCode) {
        await runNext("confirmTwoFactor");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        if (now.account.twoFactor === "off" || twoFactorCode(input) !== localAuthenticatorCode) {
          fail(401, "wrong_code");
        }
        now.account.twoFactor = "on";
        return session(now);
      },
      async turnOffTwoFactor(input: PasswordCheck) {
        await runNext("turnOffTwoFactor");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        const parsed = passwordCheckSchema.safeParse(input);
        if (!parsed.success || parsed.data.password !== now.account.password) {
          fail(400, "wrong_password");
        }
        now.account.twoFactor = "off";
        now.account.backupCodes = [];
      },
      async requestPasswordReset(input: RequestPasswordReset) {
        await runNext("requestPasswordReset");
        const parsed = requestPasswordResetSchema.safeParse(input);
        if (!parsed.success) fail(400, "invalid_email");
        if (!accounts.has(parsed.data.email)) return;
        const token = newToken();
        resets.set(token, parsed.data.email);
        send(
          "reset_password",
          parsed.data.email,
          `${product.origin}/api/auth/reset-password/${token}?callbackURL=${encodeURIComponent(product.resetPasswordPath)}`,
        );
      },
      async resetPassword(input: ResetPassword) {
        await runNext("resetPassword");
        const parsed = resetPasswordSchema.safeParse(input);
        if (!parsed.success)
          fail(400, input.token === "" ? "invalid_reset_link" : "invalid_password");
        const email = resets.get(parsed.data.token);
        const account = email === undefined ? undefined : accounts.get(email);
        if (!account) fail(400, "invalid_reset_link");
        resets.delete(parsed.data.token);
        account.password = parsed.data.password;
        if (email !== undefined) endSessionsOf(email);
      },
      async resendVerification() {
        await runNext("resendVerification");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        sendVerification(now.email);
      },
      async changePassword(input: ChangePassword) {
        await runNext("changePassword");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        const parsed = changePasswordSchema.safeParse(input);
        if (!parsed.success) {
          fail(400, input.currentPassword === "" ? "wrong_password" : "invalid_password");
        }
        if (parsed.data.currentPassword !== now.account.password) fail(400, "wrong_password");
        now.account.password = parsed.data.newPassword;
      },
      async changeName(input: ChangeName) {
        await runNext("changeName");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        const parsed = changeNameSchema.safeParse(input);
        if (!parsed.success) fail(400, "invalid_name");
        now.account.name = parsed.data.name;
        return session(now);
      },
      async signOut() {
        await runNext("signOut");
        if (signedIn !== null) sessions.delete(signedIn);
        signedIn = null;
      },
      async signedInDevices(): Promise<SignedInDevice[]> {
        await runNext("signedInDevices");
        const now = signedInNow();
        return thisDeviceFirst(
          [...sessions]
            .filter(([, stored]) => stored.email === now.email)
            .map(([id, stored]) => ({
              id,
              userAgent: stored.userAgent,
              lastActiveAt: stored.lastActiveAt,
              thisDevice: id === signedIn,
            })),
        );
      },
      async signOutDevice(input: SignOutDevice) {
        await runNext("signOutDevice");
        const now = signedInNow();
        const parsed = signOutDeviceSchema.safeParse(input);
        if (!parsed.success || parsed.data.id === signedIn) return;
        if (sessions.get(parsed.data.id)?.email === now.email) sessions.delete(parsed.data.id);
      },
      async signOutOtherDevices() {
        await runNext("signOutOtherDevices");
        endSessionsOf(signedInNow().email, signedIn);
      },
      async deleteAccount() {
        await runNext("deleteAccount");
        const now = current();
        if (!now) fail(401, "not_signed_in");
        accounts.delete(now.email);
        endSessionsOf(now.email);
        signedIn = null;
      },
      async session(signal?: AbortSignal) {
        signal?.throwIfAborted();
        await runNext("session");
        const now = current();
        return now === null ? null : session(now);
      },
    };

    return { methods, current, start };
  }

  const here = device(options.userAgent ?? localUserAgent);
  const first = options.account === undefined ? "you@example.com" : options.account;
  if (first !== null) {
    open(first, localPassword, true).name = options.name ?? "";
    if (options.signedIn !== false) here.start(first);
    for (const other of options.otherDevices ?? []) {
      openSession(first, other.userAgent, other.lastActiveAt);
    }
  }

  return {
    requireAccount() {
      if (here.current() === null) fail(401, "not_signed_in");
    },
    signedInAccount() {
      const now = here.current();
      if (now === null) fail(401, "not_signed_in");
      return session(now).account;
    },
    anotherDevice: (userAgent = "") => device(userAgent).methods,
    accountFor(email: string) {
      const found = accounts.get(email);
      return found && session({ email, account: found }).account;
    },
    lastEmail: (email: string, kind: AccountEmailKind) =>
      mail.findLast((message) => message.email === email && message.kind === kind),
    openLink: async (link: string) => {
      const token = new URL(link).searchParams.get("token") ?? "";
      const email = verifications.get(token);
      const account = email === undefined ? undefined : accounts.get(email);
      if (!account) fail(400, "invalid_reset_link");
      account.verified = true;
      verifications.delete(token);
    },
    methods: here.methods,
  };
}
