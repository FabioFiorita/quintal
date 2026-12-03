import {
  sendSignInCodeSchema,
  signInSchema,
  type ApiErrorCode,
  type SendSignInCode,
  type Session,
  type SignIn,
} from "@tastik/contracts";
import { z } from "zod";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import type { SessionStore } from "../../../session-store.ts";

const betterAuthError = z.object({ code: z.string().optional() });
const betterAuthSession = z
  .object({ user: z.object({ id: z.string(), email: z.string() }) })
  .nullable();

const signInErrors: Record<string, ApiErrorCode> = {
  INVALID_OTP: "invalid_code",
  OTP_EXPIRED: "code_expired",
  TOO_MANY_ATTEMPTS: "too_many_attempts",
};

function fail(status: number, error: ApiErrorCode): never {
  throw new TastikApiError(status, { error });
}

async function refuse(response: Response, fallback: ApiErrorCode): Promise<never> {
  if (response.status === 429) fail(429, "too_many_requests");
  const body = betterAuthError.safeParse(await response.json().catch(() => ({})));
  fail(response.status, signInErrors[body.data?.code ?? ""] ?? fallback);
}

async function asSession(response: Response): Promise<Session | null> {
  const body = betterAuthSession.safeParse(await response.json());
  if (!body.success) throw new TastikContractError(response.status, body.error);
  return body.data && { account: { id: body.data.user.id, email: body.data.user.email } };
}

export function httpAccount(baseUrl: string, request: typeof fetch, store?: SessionStore) {
  const post = (path: string, body: unknown) =>
    request(`${baseUrl}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  return {
    async sendSignInCode(input: SendSignInCode) {
      const parsed = sendSignInCodeSchema.safeParse(input);
      if (!parsed.success) fail(400, "invalid_email");
      const response = await post("/email-otp/send-verification-otp", {
        email: parsed.data.email,
        type: "sign-in",
      });
      if (!response.ok) await refuse(response, "invalid_email");
    },
    async signIn(input: SignIn) {
      const parsed = signInSchema.safeParse(input);
      if (!parsed.success) fail(400, "invalid_code");
      const response = await post("/sign-in/email-otp", {
        email: parsed.data.email,
        otp: parsed.data.code,
      });
      if (!response.ok) await refuse(response, "invalid_code");
      const token = response.headers.get("set-auth-token");
      if (store && token) await store.set(token);
      const session = await asSession(response);
      if (!session) throw new TastikContractError(response.status, "Sign-in returned no account.");
      return session;
    },
    async signOut() {
      try {
        await post("/sign-out", {});
      } finally {
        await store?.set(null);
      }
    },
    async deleteAccount() {
      const response = await post("/delete-user", {});
      if (!response.ok) await refuse(response, "not_signed_in");
      await store?.set(null);
    },
    async session(signal?: AbortSignal) {
      const response = await request(`${baseUrl}/api/auth/get-session`, { signal });
      if (!response.ok) await refuse(response, "not_signed_in");
      return asSession(response);
    },
  };
}
