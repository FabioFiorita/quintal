import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { describeErrors } from "@quintal/api/server";
import { readerOf } from "@quintal/auth/server";
import { subscriptionCheckErrorSchema, subscriptionSchema } from "../../contracts/schemas.ts";
import { freshSubscription } from "../domain.ts";
import { subscriptionsContext, type SubscriptionsDependencies } from "./shared.ts";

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
    ...describeErrors(subscriptionCheckErrorSchema, {
      401: "Not signed in",
      429: "Too many requests for this account",
      503: "The subscription couldn't be checked; try again",
    }),
  },
});

export const getSubscriptionRoute = new OpenAPIHono<{
  Bindings: SubscriptionsDependencies;
}>().openapi(route, async (context) => {
  const accountId = await context.env.accountId(context.req.raw);
  if (!accountId) return context.json({ error: "not_signed_in" as const }, 401);
  if (!(await context.env.allowChange(accountId))) {
    return context.json({ error: "too_many_changes" as const }, 429);
  }
  const subscription = await freshSubscription(subscriptionsContext(context.env), accountId);
  await context.env.subscriptions.rememberReader(accountId, readerOf(context.req.raw));
  return context.json(subscription, 200);
});
