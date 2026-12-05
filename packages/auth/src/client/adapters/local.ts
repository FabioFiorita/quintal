import {
  changeNameSchema,
  credentialsSchema,
  emailSchema,
  passwordCheckSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  twoFactorCodeSchema,
  type ChangeName,
  type Credentials,
  type PasswordCheck,
  type RequestPasswordReset,
  type ResetPassword,
  type Session,
  type SignInResult,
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
  deliverEmail?(mail: AccountMail): void;
}

export interface LocalAccountProduct extends AccountProduct {
  readonly origin: string;
}

interface LocalAccount {
  id: string;
  name: string;
  password: string;
  verified: boolean;
  sessions: number;
  twoFactor: "off" | "pending" | "on";
  backupCodes: string[];
}

export const localPassword = "a-local-password";
export const localAuthenticatorCode = "123456";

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
  let signedIn: { email: string; session: number } | null = null;
  let challenged: string | null = null;

  function fail(status: number, code: AccountFailureCode): never {
    throw product.failures.refused(status, code);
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

  const open = (email: string, verified = false) => {
    created += 1;
    const account: LocalAccount = {
      id: options.newAccountId?.() ?? `local-${created}`,
      name: "",
      password: localPassword,
      verified,
      sessions: 0,
      twoFactor: "off",
      backupCodes: [],
    };
    accounts.set(email, account);
    return account;
  };
  const start = (email: string) => {
    const account = accounts.get(email);
    if (!account) fail(401, "wrong_email_or_password");
    signedIn = { email, session: account.sessions };
  };
  const current = () => {
    if (signedIn === null) return null;
    const account = accounts.get(signedIn.email);
    if (!account || account.sessions !== signedIn.session) return null;
    return { email: signedIn.email, account };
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
  const sendVerification = (email: string) => {
    const token = newToken();
    verifications.set(token, email);
    send("verify_email", email, `${product.origin}/api/auth/verify-email?token=${token}`);
  };

  const first = options.account === undefined ? "you@example.com" : options.account;
  if (first !== null) {
    open(first, true).name = options.name ?? "";
    if (options.signedIn !== false) start(first);
  }

  const methods: AccountClient = {
    async signUp(input: Credentials) {
      await runNext("signUp");
      const { email, password } = credentials(input);
      if (accounts.has(email)) fail(422, "email_taken");
      open(email).password = password;
      start(email);
      sendVerification(email);
      return session(current()!);
    },
    async signIn(input: Credentials): Promise<SignInResult> {
      await runNext("signIn");
      const { email, password } = credentials(input);
      const account = accounts.get(email);
      if (account?.password !== password) fail(401, "wrong_email_or_password");
      if (account.twoFactor === "on") {
        signedIn = null;
        challenged = email;
        return { twoFactorRequired: true };
      }
      start(email);
      return session(current()!);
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
      account.sessions += 1;
    },
    async resendVerification() {
      await runNext("resendVerification");
      const now = current();
      if (!now) fail(401, "not_signed_in");
      sendVerification(now.email);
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
      signedIn = null;
    },
    async signOutEverywhere() {
      await runNext("signOutEverywhere");
      const now = current();
      if (!now) fail(401, "not_signed_in");
      now.account.sessions += 1;
      signedIn = null;
    },
    async deleteAccount() {
      await runNext("deleteAccount");
      const now = current();
      if (!now) fail(401, "not_signed_in");
      accounts.delete(now.email);
      signedIn = null;
    },
    async session(signal?: AbortSignal) {
      signal?.throwIfAborted();
      await runNext("session");
      const now = current();
      return now === null ? null : session(now);
    },
  };

  return {
    requireAccount() {
      if (current() === null) fail(401, "not_signed_in");
    },
    signedInAccount() {
      const now = current();
      if (now === null) fail(401, "not_signed_in");
      return session(now).account;
    },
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
    methods,
  };
}
