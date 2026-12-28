import { createRoute, z } from "@hono/zod-openapi";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";

const route = createRoute({
  method: "delete",
  path: "/synced-projects/{projectId}",
  request: { params: z.object({ projectId: z.uuid() }) },
  responses: {
    204: { description: "No copy of the project's topics is left here" },
    ...errors(400, 401, 429),
  },
});

export const removeSyncedProjectRoute = accountRoutes().openapi(route, async (context) => {
  const { projectId } = context.req.valid("param");
  await context.env.syncedTopics.removeProject(context.var.accountId, projectId);
  return context.body(null, 204);
});
