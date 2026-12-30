import { createRoute } from "@hono/zod-openapi";
import { eligibleV4Import, v4ActiveListsSchema } from "@tastik/contracts";
import { importsContext } from "../../../http/contexts.ts";
import { accountRoutes, errors } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/imports/v4/active-lists",
  responses: {
    200: {
      description: "Lists selected for free editing, or null without a nonempty v4 import.",
      content: { "application/json": { schema: v4ActiveListsSchema.nullable() } },
    },
    ...errors(401),
  },
});

export const getActiveListsRoute = accountRoutes().openapi(route, async (context) => {
  const { store, accountId } = importsContext(context);
  if (!eligibleV4Import(await store.receipt(accountId))) return context.json(null, 200);
  return context.json({ listIds: await store.activeLists(accountId) }, 200);
});
