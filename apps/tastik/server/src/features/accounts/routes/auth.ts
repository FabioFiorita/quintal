import { OpenAPIHono } from "@hono/zod-openapi";
import type { Auth } from "../auth.ts";

export interface AccountsDependencies {
  auth: Auth;
  allowAuthAttempt: (request: Request) => Promise<boolean>;
}

const limitedPaths = new Set([
  "/api/auth/sign-in/email",
  "/api/auth/sign-up/email",
  "/api/auth/request-password-reset",
  "/api/auth/reset-password",
  "/api/auth/send-verification-email",
]);

export const authRoute = new OpenAPIHono<{ Bindings: AccountsDependencies }>().on(
  ["GET", "POST"],
  "/auth/*",
  async (context) => {
    const request = context.req.raw;
    if (
      limitedPaths.has(new URL(request.url).pathname) &&
      !(await context.env.allowAuthAttempt(request))
    ) {
      return context.json({ error: "too_many_requests" }, 429);
    }
    return context.env.auth.handler(request);
  },
);
