import { SubscriptionsError } from "../contracts/subscriptions-error.pure.ts";
import type { PlanPeriod, Store } from "../contracts/codes.pure.ts";
import { z } from "zod";
import { type Entitlement, type RevenueCat, type StoreSubscription } from "./domain.ts";

export interface RevenueCatProject {
  apiKey: string;
  projectId: string;
  entitlementId: string;
}

const activeEntitlements = z.object({
  items: z.array(z.object({ entitlement_id: z.string(), expires_at: z.number().nullable() })),
});

const customerSubscriptions = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      store: z.string(),
      gives_access: z.boolean(),
      auto_renewal_status: z.string(),
      status: z.string(),
      management_url: z.string().nullable().optional(),
      product_id: z.string().nullable().optional(),
      current_period_ends_at: z.number().nullable().optional(),
    }),
  ),
});

const portal = z.object({ management_url: z.string() });

const product = z.object({
  store_identifier: z.string(),
  subscription: z.object({ duration: z.string().nullable() }).nullable().optional(),
});

const plansAcrossRequests = new Map<string, PlanPeriod | null>();

const durations: Record<string, PlanPeriod> = { P1Y: "yearly", P12M: "yearly", P1M: "monthly" };

function periodFromDurationOrAppStoreId({
  store_identifier,
  subscription,
}: z.infer<typeof product>) {
  const duration = subscription?.duration;
  if (duration) return durations[duration] ?? null;
  const named = /(?:^|[._-])(yearly|monthly)$/.exec(store_identifier)?.[1];
  return named === "yearly" || named === "monthly" ? named : null;
}

const stores: Record<string, Store> = {
  app_store: "app_store",
  mac_app_store: "app_store",
  rc_billing: "web",
};

const answerWithinMs = 5_000;

const inactive: Entitlement = { active: false, expiresAt: null };

function failed(): never {
  throw new SubscriptionsError("subscription_check_failed");
}

export function createRevenueCat(
  { apiKey, projectId, entitlementId }: RevenueCatProject,
  request: typeof fetch = fetch,
  plans: Map<string, PlanPeriod | null> = plansAcrossRequests,
): RevenueCat {
  const project = `https://api.revenuecat.com/v2/projects/${projectId}`;
  const customer = (accountId: string) => `${project}/customers/${encodeURIComponent(accountId)}`;
  const subscription = (id: string) => `${project}/subscriptions/${encodeURIComponent(id)}`;

  async function call(url: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${apiKey}`);
    const signal = AbortSignal.timeout(answerWithinMs);
    return request(url, { ...init, headers, signal }).catch(failed);
  }

  async function read<Schema extends z.ZodType>(response: Response, schema: Schema) {
    if (!response.ok) failed();
    const body = schema.safeParse(await response.json().catch(failed));
    return body.success ? body.data : failed();
  }

  return {
    async entitlement(accountId) {
      const response = await call(`${customer(accountId)}/active_entitlements`);
      if (response.status === 404) return inactive;
      const { items } = await read(response, activeEntitlements);
      const match = items.find((item) => item.entitlement_id === entitlementId);
      if (!match) return inactive;
      return {
        active: true,
        expiresAt: match.expires_at === null ? null : new Date(match.expires_at).toISOString(),
      };
    },
    async subscriptions(accountId) {
      const response = await call(`${customer(accountId)}/subscriptions`);
      if (response.status === 404) return [];
      const { items } = await read(response, customerSubscriptions);
      return items.map((item): StoreSubscription => ({
        id: item.id,
        store: stores[item.store] ?? "other",
        givesAccess: item.gives_access,
        renews: item.auto_renewal_status === "will_renew",
        trialing: item.status === "trialing",
        managementUrl: item.management_url ?? null,
        productId: item.product_id ?? null,
        periodEndsAt:
          item.current_period_ends_at == null
            ? null
            : new Date(item.current_period_ends_at).toISOString(),
      }));
    },
    async plan(productId) {
      const url = `${project}/products/${encodeURIComponent(productId)}`;
      const known = plans.get(url);
      if (known !== undefined) return known;
      const plan = periodFromDurationOrAppStoreId(await read(await call(url), product));
      plans.set(url, plan);
      return plan;
    },
    async portalLink(subscriptionId) {
      const response = await call(`${subscription(subscriptionId)}/authenticated_management_url`);
      return (await read(response, portal)).management_url;
    },
    async cancel(subscriptionId) {
      const response = await call(`${subscription(subscriptionId)}/actions/cancel`, {
        method: "POST",
      });
      if (!response.ok) failed();
    },
    async deleteCustomer(accountId) {
      const response = await call(customer(accountId), { method: "DELETE" });
      if (!response.ok && response.status !== 404) failed();
    },
  };
}
