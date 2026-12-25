import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { subscriptionManagementSchema } from "../../contracts/schemas.ts";
import { subscriptionManagement } from "../domain.ts";
import { accountWithinLimit, checkErrors, type SubscriptionsDependencies } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/subscription/management",
  description:
    "Where the current subscription was bought, whether it renews, and where to manage or cancel it. A web subscription's link opens RevenueCat's billing portal once, within five minutes, so ask when the person opens the account screen.",
  responses: {
    200: {
      description: "The current subscription's store, renewal and management link",
      content: { "application/json": { schema: subscriptionManagementSchema } },
    },
    ...checkErrors,
  },
});

export const getSubscriptionManagementRoute = new OpenAPIHono<{
  Bindings: SubscriptionsDependencies;
}>().openapi(route, async (context) => {
  const accountId = await accountWithinLimit(context.env, context.req.raw);
  return context.json(await subscriptionManagement(context.env.revenueCat, accountId), 200);
});
