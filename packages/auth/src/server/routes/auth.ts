import { OpenAPIHono } from "@hono/zod-openapi";
import { tokenSessionHeader, twoFactorCookieHeader } from "../../contracts/schemas.ts";
import type { Auth } from "../auth.ts";

export interface AuthDependencies {
  auth: Auth;
  allowAuthAttempt: (request: Request) => Promise<boolean>;
}

const limitedPaths = new Set([
  "/api/auth/sign-in/email",
  "/api/auth/sign-up/email",
  "/api/auth/sign-in/social",
  "/api/auth/link-social",
  "/api/auth/desktop-sign-in/start",
  "/api/auth/desktop-sign-in/token",
  "/api/auth/request-password-reset",
  "/api/auth/reset-password",
  "/api/auth/change-password",
  "/api/auth/send-verification-email",
  "/api/auth/delete-user",
  "/api/auth/two-factor/enable",
  "/api/auth/two-factor/disable",
  "/api/auth/two-factor/generate-backup-codes",
  "/api/auth/two-factor/verify-totp",
  "/api/auth/two-factor/verify-backup-code",
]);

const twoFactorCookie = /^(?:__Secure-)?better-auth\.two_factor=[^;]+/;

function withTwoFactorCookie(request: Request) {
  const pending = twoFactorCookie.exec(request.headers.get(twoFactorCookieHeader) ?? "")?.[0];
  if (!pending) return request;
  const headers = new Headers(request.headers);
  headers.set("cookie", [headers.get("cookie"), pending].filter(Boolean).join("; "));
  return new Request(request, { headers });
}

function pendingTwoFactorCookie(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => twoFactorCookie.exec(cookie)?.[0])
    .find((cookie) => cookie !== undefined);
}

function askingForCode(response: Response, request: Request) {
  const pending = pendingTwoFactorCookie(response);
  if (!pending) return response;
  const challenge = new Response(response.body, response);
  challenge.headers.delete("set-auth-token");
  if (request.headers.has(tokenSessionHeader)) {
    challenge.headers.set(twoFactorCookieHeader, pending);
  }
  return challenge;
}

export const authRoute = new OpenAPIHono<{ Bindings: AuthDependencies }>()
  .get("/auth/email-confirmed", (context) => context.env.auth.emailConfirmed(context.req.raw))
  .on(["GET", "POST"], "/auth/*", async (context) => {
    const request = context.req.raw;
    if (
      limitedPaths.has(new URL(request.url).pathname) &&
      !(await context.env.allowAuthAttempt(request))
    ) {
      return context.json({ error: "too_many_requests" }, 429);
    }
    return askingForCode(await context.env.auth.handler(withTwoFactorCookie(request)), request);
  });
