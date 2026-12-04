import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { subscriptionCheckErrorSchema, subscriptionSchema } from "../../contracts/schemas.ts";
import { freshSubscription } from "../domain.ts";
import { subscriptionsContext, type SubscriptionsDependencies } from "./shared.ts";

const error = (description: string) => ({
  description,
  content: { "application/json": { schema: subscriptionCheckErrorSchema } },
});

const route = createRoute({
  method: "get",
  path: "/subscription",
  description:
    "Asks the store again and remembers the answer. Call it after a purchase so the app opens right away.",
  responses: {
    200: {
      description: "Whether the account's subscription is active",
      content: { "application/json": { schema: subscriptionSchema } },
    },
    401: error("Not signed in"),
    503: error("The subscription couldn't be checked; try again"),
  },
});

export const getSubscriptionRoute = new OpenAPIHono<{
  Bindings: SubscriptionsDependencies;
}>().openapi(route, async (context) => {
  const accountId = await context.env.accountId(context.req.raw);
  if (!accountId) return context.json({ error: "not_signed_in" as const }, 401);
  return context.json(await freshSubscription(subscriptionsContext(context.env), accountId), 200);
});
