import { createRoute } from "@hono/zod-openapi";
import { syncedTopicSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";

const route = createRoute({
  method: "post",
  path: "/synced-topics",
  description:
    "Keeps a copy of the topic, unless a newer version is already here. Anything from a local_only project is refused.",
  request: { body: jsonBody(syncedTopicSchema) },
  responses: { 204: { description: "The copy is at least this new" }, ...errors(400, 401, 429) },
});

export const saveSyncedTopicRoute = accountRoutes().openapi(route, async (context) => {
  await context.env.syncedTopics.saveUnlessOlder(context.var.accountId, context.req.valid("json"));
  return context.body(null, 204);
});
