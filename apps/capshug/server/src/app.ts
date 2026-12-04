import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { healthSchema } from "@capshug/contracts";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { authRoute, type AuthDependencies } from "@quintal/auth/server";

const health = createRoute({
  method: "get",
  path: "/health",
  responses: {
    200: {
      description: "Server is running",
      content: { "application/json": { schema: healthSchema } },
    },
  },
});

export function createApp() {
  const app = new OpenAPIHono<{ Bindings: AuthDependencies }>().basePath("/api");
  app.use(
    cors({
      origin: [],
      allowMethods: ["GET", "POST", "PATCH", "DELETE"],
      allowHeaders: ["authorization", "content-type", tokenSessionHeader, twoFactorCookieHeader],
      exposeHeaders: ["set-auth-token", twoFactorCookieHeader],
      maxAge: 600,
    }),
  );
  return app
    .openapi(health, (context) => context.json({ status: "ok" as const }, 200))
    .route("/", authRoute);
}

export function openApiDocument() {
  return createApp().getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "Capshug API", version: "1.0.0" },
  });
}
