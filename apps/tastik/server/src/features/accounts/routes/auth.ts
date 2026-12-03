import { OpenAPIHono } from "@hono/zod-openapi";
import type { Auth } from "../auth.ts";

export interface AccountsDependencies {
  auth: Auth;
  allowSignInCode: (request: Request) => Promise<boolean>;
}

const sendCodePath = "/api/auth/email-otp/send-verification-otp";

export const authRoute = new OpenAPIHono<{ Bindings: AccountsDependencies }>().on(
  ["GET", "POST"],
  "/auth/*",
  async (context) => {
    const request = context.req.raw;
    if (
      new URL(request.url).pathname === sendCodePath &&
      !(await context.env.allowSignInCode(request))
    ) {
      return context.json({ error: "too_many_requests" }, 429);
    }
    return context.env.auth.handler(request);
  },
);
