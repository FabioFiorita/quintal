import { createRoute } from "@hono/zod-openapi";
import { jsonBody, validatedRoutes } from "@quintal/api/server";
import { SubscriptionsError } from "@quintal/subscriptions/server";
import { eligibleV4Import, v4ActiveListsSchema, type ApiErrorCode } from "@tastik/contracts";
import { ListsError } from "../../lists/domain.ts";
import { errorResponses } from "../../lists/routes/shared.ts";
import { importsContext, type ImportsEnv } from "./shared.ts";

const route = createRoute({
  method: "put",
  path: "/imports/v4/active-lists",
  request: { body: jsonBody(v4ActiveListsSchema) },
  responses: {
    200: {
      description: "The owner's Simple and Stepper lists selected for free editing.",
      content: { "application/json": { schema: v4ActiveListsSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    429: errorResponses[429],
  },
});

export const setActiveListsRoute = validatedRoutes<ImportsEnv, ApiErrorCode>().openapi(
  route,
  async (context) => {
    const { store, accountId } = await importsContext(context);
    const { listIds } = context.req.valid("json");
    if (!eligibleV4Import(await store.receipt(accountId))) {
      throw new SubscriptionsError("subscription_required");
    }
    if (!(await store.setActiveLists(accountId, listIds))) throw new ListsError("invalid_input");
    return context.json({ listIds }, 200);
  },
);
