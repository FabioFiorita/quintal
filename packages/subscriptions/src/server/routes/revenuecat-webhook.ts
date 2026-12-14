import { OpenAPIHono } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { z } from "zod";
import { freshSubscription } from "../domain.ts";
import { subscriptionsContext, type SubscriptionsDependencies } from "./shared.ts";

const path = "/webhooks/revenuecat";
export const revenueCatWebhookPath = `/api${path}`;
const payload = z.object({
  event: z.object({
    type: z.string().min(1),
    app_user_id: z.string().nullish(),
    original_app_user_id: z.string().nullish(),
    aliases: z.array(z.string()).optional(),
    transferred_from: z.array(z.string()).optional(),
    transferred_to: z.array(z.string()).optional(),
  }),
});

async function authorized(header: string, secret: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    crypto.getRandomValues(new Uint8Array(32)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(secret));
  return crypto.subtle.verify(
    "HMAC",
    key,
    signature,
    encoder.encode(header.replace(/^Bearer /, "")),
  );
}

export const revenueCatWebhookRoute = new OpenAPIHono<{ Bindings: SubscriptionsDependencies }>();

revenueCatWebhookRoute.openAPIRegistry.registerPath({
  method: "post",
  path,
  description:
    "Refresh the affected accounts from RevenueCat. Requires the configured Authorization header.",
  request: { body: jsonBody(payload) },
  responses: {
    200: { description: "Event received" },
    400: { description: "Invalid event" },
    401: { description: "Missing or incorrect authorization" },
    503: { description: "Webhook unavailable or subscription check failed; retry later" },
  },
});

revenueCatWebhookRoute.post(path, async (context) => {
  const secret = context.env.revenueCatWebhookSecret?.trim();
  if (!secret) return context.body(null, 503);
  const header = context.req.header("Authorization");
  if (!header || !(await authorized(header, secret))) return context.body(null, 401);

  const parsed = payload.safeParse(await context.req.json().catch(() => null));
  if (!parsed.success) return context.body(null, 400);
  const { event } = parsed.data;
  if (event.type === "TEST") return context.body(null, 200);

  const ids = new Set<string>();
  for (const id of [
    event.app_user_id,
    event.original_app_user_id,
    ...(event.aliases ?? []),
    ...(event.transferred_from ?? []),
    ...(event.transferred_to ?? []),
  ]) {
    if (id?.trim() && !id.startsWith("$RCAnonymousID:")) ids.add(id);
  }
  const subscriptions = subscriptionsContext(context.env);
  for (const id of await subscriptions.store.existingAccounts([...ids])) {
    await freshSubscription(subscriptions, id);
  }
  return context.body(null, 200);
});
