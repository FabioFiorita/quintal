import {
  credentialsSchema,
  emailSchema,
  passwordCheckSchema,
  twoFactorCodeSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  type Credentials,
  type PasswordCheck,
  type SignInResult,
  type TwoFactorCode,
  type TwoFactorSetup,
  type RequestPasswordReset,
  type ResetPassword,
  type Session,
} from "@quintal/auth/contracts";
import { type ApiErrorCode } from "@tastik/contracts";
import { TastikApiError } from "../../../errors.ts";

export type AccountEmailKind = "verify_email" | "reset_password";

export interface AccountMail {
  kind: AccountEmailKind;
  email: string;
  link: string;
}

export interface LocalAccountOptions {
  readonly account?: string | null;
  readonly signedIn?: boolean;
  deliverEmail?(mail: AccountMail): void;
}

interface LocalAccount {
  id: string;
  password: string;
  verified: boolean;
  sessions: number;
  twoFactor: "off" | "pending" | "on";
  backupCodes: string[];
}

const localOrigin = "http://tastik.local";
export const localPassword = "a-local-password";
export const localAuthenticatorCode = "123456";

function fail(status: number, error: ApiErrorCode): never {
  throw new TastikApiError(status, { error });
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

export function localAccount(
  options: LocalAccountOptions,
  runNext: (
    operation:
      | "signUp"
      | "signIn"
      | "verifyTwoFactor"
      | "setUpTwoFactor"
      | "confirmTwoFactor"
      | "turnOffTwoFactor"
      | "requestPasswordReset"
      | "resetPassword"
      | "resendVerification"
      | "signOut"
      | "signOutEverywhere"
      | "deleteAccount"
      | "session",
  ) => Promise<void>,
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

  const open = (email: string, verified = false) => {
    created += 1;
    const account: LocalAccount = {
      id: `local-${created}`,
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
    send("verify_email", email, `${localOrigin}/api/auth/verify-email?token=${token}`);
  };

  const first = options.account === undefined ? "you@example.com" : options.account;
  if (first !== null) {
    open(first, true);
    if (options.signedIn !== false) start(first);
  }

  return {
    requireAccount() {
      if (current() === null) fail(401, "not_signed_in");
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
    methods: {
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
        return {
          authenticatorLink: `otpauth://totp/Tastik:${encodeURIComponent(now.email)}?secret=LOCALSECRET&issuer=Tastik`,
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
          `${localOrigin}/api/auth/reset-password/${token}?callbackURL=%2Fapp%2Freset-password`,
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
    },
  };
}
