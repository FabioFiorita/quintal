import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";

const healthSchema = z.object({ status: z.literal("ok") });

const route = createRoute({
  method: "get",
  path: "/health",
  responses: {
    200: {
      description: "Server is running",
      content: { "application/json": { schema: healthSchema } },
    },
  },
});

export const healthRoute = new OpenAPIHono().openapi(route, (context) =>
  context.json({ status: "ok" as const }, 200),
);
