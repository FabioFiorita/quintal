import { z } from "zod";
import { SubscriptionsError, type Entitlement } from "./domain.ts";

export interface RevenueCatProject {
  apiKey: string;
  projectId: string;
  entitlementId: string;
}

const activeEntitlements = z.object({
  items: z.array(z.object({ entitlement_id: z.string(), expires_at: z.number().nullable() })),
});

export function revenueCatEntitlement(
  { apiKey, projectId, entitlementId }: RevenueCatProject,
  request: typeof fetch = fetch,
) {
  return async (accountId: string): Promise<Entitlement> => {
    const url = `https://api.revenuecat.com/v2/projects/${projectId}/customers/${encodeURIComponent(accountId)}/active_entitlements`;
    const response = await request(url, {
      headers: { authorization: `Bearer ${apiKey}` },
    }).catch(() => {
      throw new SubscriptionsError("subscription_check_failed");
    });
    if (response.status === 404) return { active: false, expiresAt: null };
    if (!response.ok) throw new SubscriptionsError("subscription_check_failed");
    const body = activeEntitlements.safeParse(await response.json());
    if (!body.success) throw new SubscriptionsError("subscription_check_failed");
    const match = body.data.items.find((item) => item.entitlement_id === entitlementId);
    if (!match) return { active: false, expiresAt: null };
    return {
      active: true,
      expiresAt: match.expires_at === null ? null : new Date(match.expires_at).toISOString(),
    };
  };
}
