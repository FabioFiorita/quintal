import {
  credentialsSchema,
  emailSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  type ApiErrorCode,
  type Credentials,
  type RequestPasswordReset,
  type ResetPassword,
  type Session,
} from "@tastik/contracts";
import { z } from "zod";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import type { SessionStore } from "../../../session-store.ts";

const betterAuthError = z.object({ code: z.string().optional() });
const betterAuthUser = z.object({ id: z.string(), email: z.string(), emailVerified: z.boolean() });
const betterAuthSession = z.object({ user: betterAuthUser }).nullable();

export const resetPasswordPath = "/app/reset-password";
const afterVerification = "/app/";

const accountErrors: Record<string, ApiErrorCode> = {
  INVALID_EMAIL: "invalid_email",
  INVALID_EMAIL_OR_PASSWORD: "wrong_email_or_password",
  PASSWORD_TOO_SHORT: "invalid_password",
  PASSWORD_TOO_LONG: "invalid_password",
  USER_ALREADY_EXISTS: "email_taken",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "email_taken",
  INVALID_TOKEN: "invalid_reset_link",
};

function fail(status: number, error: ApiErrorCode): never {
  throw new TastikApiError(status, { error });
}

function credentials(input: Credentials) {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) fail(400, "invalid_email");
  const parsed = credentialsSchema.safeParse({ ...input, email: email.data });
  if (!parsed.success) fail(400, "invalid_password");
  return parsed.data;
}

async function refuse(response: Response, fallback: ApiErrorCode): Promise<never> {
  if (response.status === 429) fail(429, "too_many_requests");
  const body = betterAuthError.safeParse(await response.json().catch(() => ({})));
  fail(response.status, accountErrors[body.data?.code ?? ""] ?? fallback);
}

function asSession(user: z.infer<typeof betterAuthUser>): Session {
  return { account: { id: user.id, email: user.email, emailVerified: user.emailVerified } };
}

export function httpAccount(baseUrl: string, request: typeof fetch, store?: SessionStore) {
  const post = (path: string, body: unknown) =>
    request(`${baseUrl}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  async function signedIn(response: Response, fallback: ApiErrorCode) {
    if (!response.ok) await refuse(response, fallback);
    const token = response.headers.get("set-auth-token");
    if (store && token) await store.set(token);
    const body = z.object({ user: betterAuthUser }).safeParse(await response.json());
    if (!body.success) throw new TastikContractError(response.status, body.error);
    return asSession(body.data.user);
  }

  async function session(signal?: AbortSignal) {
    const response = await request(`${baseUrl}/api/auth/get-session`, { signal });
    if (!response.ok) await refuse(response, "not_signed_in");
    const body = betterAuthSession.safeParse(await response.json());
    if (!body.success) throw new TastikContractError(response.status, body.error);
    return body.data && asSession(body.data.user);
  }

  return {
    async signUp(input: Credentials) {
      const { email, password } = credentials(input);
      return signedIn(
        await post("/sign-up/email", { email, password, name: "", callbackURL: afterVerification }),
        "invalid_email",
      );
    },
    async signIn(input: Credentials) {
      const { email, password } = credentials(input);
      return signedIn(await post("/sign-in/email", { email, password }), "wrong_email_or_password");
    },
    async requestPasswordReset(input: RequestPasswordReset) {
      const parsed = requestPasswordResetSchema.safeParse(input);
      if (!parsed.success) fail(400, "invalid_email");
      const response = await post("/request-password-reset", {
        email: parsed.data.email,
        redirectTo: resetPasswordPath,
      });
      if (!response.ok) await refuse(response, "invalid_email");
    },
    async resetPassword(input: ResetPassword) {
      const parsed = resetPasswordSchema.safeParse(input);
      if (!parsed.success)
        fail(400, input.token === "" ? "invalid_reset_link" : "invalid_password");
      const response = await post("/reset-password", {
        token: parsed.data.token,
        newPassword: parsed.data.password,
      });
      if (!response.ok) await refuse(response, "invalid_reset_link");
    },
    async resendVerification() {
      const current = await session();
      if (!current) fail(401, "not_signed_in");
      const response = await post("/send-verification-email", {
        email: current.account.email,
        callbackURL: afterVerification,
      });
      if (!response.ok) await refuse(response, "not_signed_in");
    },
    async signOut() {
      try {
        await post("/sign-out", {});
      } finally {
        await store?.set(null);
      }
    },
    async signOutEverywhere() {
      const response = await post("/revoke-sessions", {});
      if (!response.ok) await refuse(response, "not_signed_in");
      await store?.set(null);
    },
    async deleteAccount() {
      const response = await post("/delete-user", {});
      if (!response.ok) await refuse(response, "not_signed_in");
      await store?.set(null);
    },
    session,
  };
}
