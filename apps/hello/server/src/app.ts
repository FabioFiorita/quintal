import { healthSchema } from "@hello/contracts";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { greetingRoutes, type GreetingDependencies } from "./features/greetings/routes.ts";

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
  return new OpenAPIHono<{ Bindings: GreetingDependencies }>()
    .openapi(health, (context) => context.json({ status: "ok" }, 200))
    .route("/", greetingRoutes());
}

export function openApiDocument() {
  return createApp().getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "Hello API", version: "1.0.0" },
  });
}
