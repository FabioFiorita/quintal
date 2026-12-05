import { OpenAPIHono } from "@hono/zod-openapi";
import { authRoute, type AuthDependencies } from "./auth.ts";

export function authTestApp() {
  return new OpenAPIHono<{ Bindings: AuthDependencies }>().basePath("/api").route("/", authRoute);
}
