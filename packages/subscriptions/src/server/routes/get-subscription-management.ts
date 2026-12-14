import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import {
  subscriptionCheckErrorSchema,
  subscriptionManagementSchema,
} from "../../contracts/schemas.ts";
import { subscriptionManagement } from "../domain.ts";
import type { SubscriptionsDependencies } from "./shared.ts";

const error = (description: string) => ({
  description,
  content: { "application/json": { schema: subscriptionCheckErrorSchema } },
});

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
    401: error("Not signed in"),
    429: error("Too many requests for this account"),
    503: error("The subscription couldn't be checked; try again"),
  },
});

export const getSubscriptionManagementRoute = new OpenAPIHono<{
  Bindings: SubscriptionsDependencies;
}>().openapi(route, async (context) => {
  const accountId = await context.env.accountId(context.req.raw);
  if (!accountId) return context.json({ error: "not_signed_in" as const }, 401);
  if (!(await context.env.allowChange(accountId))) {
    return context.json({ error: "too_many_changes" as const }, 429);
  }
  return context.json(await subscriptionManagement(context.env.revenueCat, accountId), 200);
});
