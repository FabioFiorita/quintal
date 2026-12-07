import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";

declare const QUINTAL_RELEASE_COMMIT: string | undefined;

const commit = typeof QUINTAL_RELEASE_COMMIT === "string" ? QUINTAL_RELEASE_COMMIT : "local";

const healthSchema = z.object({
  status: z.literal("ok"),
  version: z.string().describe("The product's version, from its app-version.json"),
  commit: z.string().describe('The deployed commit, or "local" outside a deploy'),
});

const route = createRoute({
  method: "get",
  path: "/health",
  responses: {
    200: {
      description: "Server is running, with the version and commit it runs",
      content: { "application/json": { schema: healthSchema } },
    },
  },
});

export function healthRoute(version: string) {
  return new OpenAPIHono().openapi(route, (context) =>
    context.json({ status: "ok" as const, version, commit }, 200),
  );
}
