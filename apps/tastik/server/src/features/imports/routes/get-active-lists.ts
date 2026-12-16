import { createRoute } from "@hono/zod-openapi";
import { validatedRoutes } from "@quintal/api/server";
import { eligibleV4Import, v4ActiveListsSchema, type ApiErrorCode } from "@tastik/contracts";
import { errorResponses } from "../../lists/routes/shared.ts";
import { importsContext, type ImportsEnv } from "./shared.ts";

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

export const getActiveListsRoute = validatedRoutes<ImportsEnv, ApiErrorCode>().openapi(
  route,
  async (context) => {
    const { store, accountId } = await importsContext(context);
    if (!eligibleV4Import(await store.receipt(accountId))) return context.json(null, 200);
    return context.json({ listIds: await store.activeLists(accountId) }, 200);
  },
);
