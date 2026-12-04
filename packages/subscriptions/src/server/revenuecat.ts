import { z } from "zod";
import { SubscriptionsError, type Entitlement, type RevenueCat } from "./domain.ts";

export interface RevenueCatProject {
  apiKey: string;
  projectId: string;
  entitlementId: string;
}

const activeEntitlements = z.object({
  items: z.array(z.object({ entitlement_id: z.string(), expires_at: z.number().nullable() })),
});

const inactive: Entitlement = { active: false, expiresAt: null };

export function createRevenueCat(
  { apiKey, projectId, entitlementId }: RevenueCatProject,
  request: typeof fetch = fetch,
): RevenueCat {
  const customer = (accountId: string) =>
    `https://api.revenuecat.com/v2/projects/${projectId}/customers/${encodeURIComponent(accountId)}`;

  async function call(url: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${apiKey}`);
    return request(url, { ...init, headers }).catch(() => {
      throw new SubscriptionsError("subscription_check_failed");
    });
  }

  return {
    async entitlement(accountId) {
      const response = await call(`${customer(accountId)}/active_entitlements`);
      if (response.status === 404) return inactive;
      if (!response.ok) throw new SubscriptionsError("subscription_check_failed");
      const body = activeEntitlements.safeParse(await response.json());
      if (!body.success) throw new SubscriptionsError("subscription_check_failed");
      const match = body.data.items.find((item) => item.entitlement_id === entitlementId);
      if (!match) return inactive;
      return {
        active: true,
        expiresAt: match.expires_at === null ? null : new Date(match.expires_at).toISOString(),
      };
    },
  };
}
