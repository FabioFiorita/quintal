import { createRoute } from "@hono/zod-openapi";
import { eligibleV4Import, v4ActiveListsSchema } from "@tastik/contracts";
import { accountRoutes, errorResponses } from "../../lists/routes/shared.ts";
import { importsContext, type ImportsBindings } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/imports/v4/active-lists",
  responses: {
    200: {
      description: "Lists selected for free editing, or null without a nonempty v4 import.",
      content: { "application/json": { schema: v4ActiveListsSchema.nullable() } },
    },
    401: errorResponses[401],
  },
});

export const getActiveListsRoute = accountRoutes<ImportsBindings>().openapi(
  route,
  async (context) => {
    const { store, accountId } = importsContext(context);
    if (!eligibleV4Import(await store.receipt(accountId))) return context.json(null, 200);
    return context.json({ listIds: await store.activeLists(accountId) }, 200);
  },
);
