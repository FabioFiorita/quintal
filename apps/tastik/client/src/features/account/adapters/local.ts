import {
  sendSignInCodeSchema,
  signInCodeLength,
  signInSchema,
  type ApiErrorCode,
  type SendSignInCode,
  type Session,
  type SignIn,
} from "@tastik/contracts";
import { TastikApiError } from "../../../errors.ts";

export interface LocalAccountOptions {
  readonly account?: string | null;
  now?(): string;
  deliverCode?(email: string, code: string): void;
}

interface PendingCode {
  code: string;
  expiresAt: number;
  attempts: number;
}

const codeLifetime = 5 * 60 * 1000;
const allowedAttempts = 3;

function fail(status: number, error: ApiErrorCode): never {
  throw new TastikApiError(status, { error });
}

function randomCode() {
  return Array.from({ length: signInCodeLength }, () => Math.floor(Math.random() * 10)).join("");
}

export function localAccount(
  options: LocalAccountOptions,
  runNext: (
    operation: "sendSignInCode" | "signIn" | "signOut" | "deleteAccount" | "session",
  ) => Promise<void>,
) {
  let email = options.account === undefined ? "you@example.com" : options.account;
  const codes = new Map<string, PendingCode>();
  const now = () => Date.parse(options.now?.() ?? new Date().toISOString());
  const deletions = new Map<string, number>();
  const idFor = (address: string) => {
    const deleted = deletions.get(address) ?? 0;
    return deleted === 0 ? `local-${address}` : `local-${address}-${deleted + 1}`;
  };
  const session = (address: string): Session => ({
    account: { id: idFor(address), email: address },
  });

  return {
    requireAccount() {
      if (email === null) fail(401, "not_signed_in");
    },
    lastCode: (address: string) => codes.get(address)?.code,
    methods: {
      async sendSignInCode(input: SendSignInCode) {
        await runNext("sendSignInCode");
        const parsed = sendSignInCodeSchema.safeParse(input);
        if (!parsed.success) fail(400, "invalid_email");
        const code = randomCode();
        codes.set(parsed.data.email, { code, expiresAt: now() + codeLifetime, attempts: 0 });
        options.deliverCode?.(parsed.data.email, code);
      },
      async signIn(input: SignIn) {
        await runNext("signIn");
        const parsed = signInSchema.safeParse(input);
        if (!parsed.success) fail(400, "invalid_code");
        const pending = codes.get(parsed.data.email);
        if (!pending) fail(400, "invalid_code");
        if (pending.expiresAt < now()) {
          codes.delete(parsed.data.email);
          fail(400, "code_expired");
        }
        if (pending.attempts >= allowedAttempts) {
          codes.delete(parsed.data.email);
          fail(403, "too_many_attempts");
        }
        if (pending.code !== parsed.data.code) {
          pending.attempts += 1;
          fail(400, "invalid_code");
        }
        codes.delete(parsed.data.email);
        email = parsed.data.email;
        return session(email);
      },
      async signOut() {
        await runNext("signOut");
        email = null;
      },
      async deleteAccount() {
        await runNext("deleteAccount");
        if (email === null) fail(401, "not_signed_in");
        deletions.set(email, (deletions.get(email) ?? 0) + 1);
        email = null;
      },
      async session(signal?: AbortSignal) {
        signal?.throwIfAborted();
        await runNext("session");
        return email === null ? null : session(email);
      },
    },
  };
}
