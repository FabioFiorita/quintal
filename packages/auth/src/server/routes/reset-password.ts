import { OpenAPIHono } from "@hono/zod-openapi";
import { resetPasswordPath, type ResetPasswordPage } from "../reset-password.ts";

export function resetPasswordRoute<Path extends string = typeof resetPasswordPath>(
  page: ResetPasswordPage,
  path?: Path,
) {
  return new OpenAPIHono().get(path ?? resetPasswordPath, (context) => page(context.req.raw));
}
