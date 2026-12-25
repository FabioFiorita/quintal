import type { responseReader } from "@quintal/api/client";
import { subscriptionManagementSchema, subscriptionSchema } from "../contracts/schemas.ts";
import type { SubscriptionClient } from "./hooks.ts";

export function httpSubscription({
  baseUrl,
  fetch: request,
  read,
}: {
  baseUrl: string;
  fetch: typeof fetch;
  read: ReturnType<typeof responseReader>["read"];
}): SubscriptionClient {
  const get = (path: string, signal?: AbortSignal) => request(new URL(path, baseUrl), { signal });
  return {
    subscription: async (signal) =>
      read(await get("/api/subscription", signal), subscriptionSchema),
    subscriptionManagement: async (signal) =>
      read(await get("/api/subscription/management", signal), subscriptionManagementSchema),
  };
}
