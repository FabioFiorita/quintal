import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { healthSchema } from "@capshug/contracts";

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
  return new OpenAPIHono()
    .basePath("/api")
    .openapi(health, (context) => context.json({ status: "ok" as const }, 200));
}

export function openApiDocument() {
  return createApp().getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "Capshug API", version: "1.0.0" },
  });
}
