import { OpenAPIHono } from "@hono/zod-openapi";
import { resetPasswordPath, type ResetPasswordPage } from "../reset-password.ts";

export function resetPasswordRoute(page: ResetPasswordPage) {
  return new OpenAPIHono().get(resetPasswordPath, (context) => page(context.req.raw));
}
