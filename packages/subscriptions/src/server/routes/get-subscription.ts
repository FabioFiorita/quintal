import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { readerOf } from "@quintal/auth/server";
import { subscriptionSchema } from "../../contracts/schemas.ts";
import { freshSubscription } from "../domain.ts";
import {
  accountWithinLimit,
  checkErrors,
  subscriptionsContext,
  type SubscriptionsDependencies,
} from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/subscription",
  description:
    "Asks the store again and remembers the answer, with the language and time zone to write the account's subscription emails in. Call it after a purchase so the app opens right away.",
  responses: {
    200: {
      description: "Whether the account's subscription is active",
      content: { "application/json": { schema: subscriptionSchema } },
    },
    ...checkErrors,
  },
});

export const getSubscriptionRoute = new OpenAPIHono<{
  Bindings: SubscriptionsDependencies;
}>().openapi(route, async (context) => {
  const accountId = await accountWithinLimit(context.env, context.req.raw);
  const subscription = await freshSubscription(subscriptionsContext(context.env), accountId);
  await context.env.subscriptions.rememberReader(accountId, readerOf(context.req.raw));
  return context.json(subscription, 200);
});
