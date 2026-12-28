import { createRoute } from "@hono/zod-openapi";
import { syncedTopicsSchema } from "@porcelain/contracts";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/synced-topics",
  responses: {
    200: {
      description: "What the account's machines copied here, newest first",
      content: { "application/json": { schema: syncedTopicsSchema } },
    },
    ...errors(401),
  },
});

export const listSyncedTopicsRoute = accountRoutes().openapi(route, async (context) =>
  context.json({ topics: await context.env.syncedTopics.list(context.var.accountId) }, 200),
);
