import { CapshugApiError } from "@capshug/client";

export function requiresSubscription(error: unknown) {
  return error instanceof CapshugApiError && error.body.error === "subscription_required";
}
