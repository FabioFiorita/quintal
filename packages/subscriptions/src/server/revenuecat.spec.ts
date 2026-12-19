import { expect, test, vi } from "vitest";
import type { PlanPeriod, Store } from "../contracts/codes.pure.ts";
import { confirmedLapsed, forgetCustomer, subscriptionManagement } from "./domain.ts";
import { createLocalRevenueCat } from "./local.ts";
import { createRevenueCat } from "./revenuecat.ts";
import { testRevenueCat } from "./testing.ts";

const project = { apiKey: "sk_test", projectId: "proj1", entitlementId: "entl_pro" };

interface Customer {
  entitlements: { entitlement_id: string; expires_at: number | null }[];
  subscriptions: {
    id: string;
    store: string;
    gives_access: boolean;
    auto_renewal_status: string;
    status: string;
    management_url: string | null;
    product_id: string | null;
    current_period_ends_at: number | null;
  }[];
}

interface Product {
  store_identifier: string;
  subscription: { duration: string | null };
}

const durations: Record<PlanPeriod, string> = { yearly: "P1Y", monthly: "P1M" };

function productAsRevenueCatAnswersToday(store: Store, plan: PlanPeriod): [string, Product] {
  if (store === "app_store") {
    const id = `com.example.app.pro.${plan}`;
    return [`prod-${id}`, { store_identifier: id, subscription: { duration: null } }];
  }
  const id = `app_pro_${plan}`;
  return [`prod-${id}`, { store_identifier: id, subscription: { duration: durations[plan] } }];
}

const rawStores: Record<Store, string> = {
  app_store: "app_store",
  web: "rc_billing",
  other: "test_store",
};

function revenueCatApi() {
  const customers = new Map<string, Customer>();
  const products = new Map<string, Product>();
  const requests: Request[] = [];
  const state = { down: false };
  const notFound = () =>
    Response.json({ type: "resource_missing", object: "error" }, { status: 404 });

  const request: typeof fetch = async (input, init) => {
    const incoming = new Request(input, init);
    requests.push(incoming);
    if (state.down) return Response.json({ type: "server_error" }, { status: 500 });
    const path = decodeURIComponent(new URL(incoming.url).pathname);
    const [, productId] = /^\/v2\/projects\/proj1\/products\/([^/]+)$/.exec(path) ?? [];
    if (productId !== undefined) {
      const product = products.get(productId);
      return product ? Response.json({ object: "product", id: productId, ...product }) : notFound();
    }
    const [, customerId, resource] =
      /^\/v2\/projects\/proj1\/customers\/([^/]+)(?:\/(\w+))?$/.exec(path) ?? [];
    if (customerId !== undefined) {
      const customer = customers.get(customerId);
      if (!customer) return notFound();
      if (incoming.method === "DELETE" && !resource) {
        customers.delete(customerId);
        return Response.json({ object: "customer", id: customerId, deleted_at: 1 });
      }
      if (resource === "active_entitlements")
        return Response.json({ items: customer.entitlements });
      if (resource === "subscriptions") return Response.json({ items: customer.subscriptions });
      return notFound();
    }
    const [, subscriptionId, action] =
      /^\/v2\/projects\/proj1\/subscriptions\/([^/]+)\/(authenticated_management_url|actions\/cancel)$/.exec(
        path,
      ) ?? [];
    const subscription = [...customers.values()]
      .flatMap((customer) => customer.subscriptions)
      .find((candidate) => candidate.id === subscriptionId);
    if (!subscription) return notFound();
    if (subscription.store !== "rc_billing") {
      return Response.json({ type: "invalid_request" }, { status: 422 });
    }
    if (action === "actions/cancel" && incoming.method === "POST") {
      subscription.auto_renewal_status = "will_not_renew";
      return Response.json(subscription);
    }
    return Response.json({
      object: "authenticated_management_url",
      management_url: `https://billing.revenuecat.example/portal/${subscription.id}`,
    });
  };

  function subscribe(
    accountId: string,
    expiresAt: string | null,
    store: Store = "app_store",
    trialing = false,
    plan: PlanPeriod = "yearly",
  ) {
    const [productId, product] = productAsRevenueCatAnswersToday(store, plan);
    products.set(productId, product);
    customers.set(accountId, {
      entitlements: [
        { entitlement_id: "entl_other", expires_at: null },
        {
          entitlement_id: "entl_pro",
          expires_at: expiresAt === null ? null : Date.parse(expiresAt),
        },
      ],
      subscriptions: [
        {
          id: `sub-${accountId}`,
          store: rawStores[store],
          gives_access: true,
          auto_renewal_status: expiresAt === null ? "will_not_renew" : "will_renew",
          status: trialing ? "trialing" : "active",
          management_url:
            store === "app_store" ? "https://apps.apple.com/account/subscriptions" : null,
          product_id: expiresAt === null ? null : productId,
          current_period_ends_at: expiresAt === null ? null : Date.parse(expiresAt),
        },
      ],
    });
  }

  function onlySubscription(accountId: string) {
    const [subscription] = customers.get(accountId)?.subscriptions ?? [];
    if (!subscription) throw new Error(`${accountId} has no subscription`);
    return subscription;
  }

  function stopRenewing(accountId: string) {
    onlySubscription(accountId).auto_renewal_status = "will_not_renew";
  }

  function end(accountId: string) {
    Object.assign(onlySubscription(accountId), {
      gives_access: false,
      status: "expired",
      auto_renewal_status: "will_not_renew",
    });
    const customer = customers.get(accountId);
    if (customer) customer.entitlements = [];
  }

  return {
    customers,
    products,
    requests,
    state,
    subscribe,
    stopRenewing,
    end,
    revenueCat: createRevenueCat(project, request, new Map()),
  };
}

testRevenueCat("RevenueCat's REST API", () => {
  const api = revenueCatApi();
  return {
    revenueCat: api.revenueCat,
    subscribe: api.subscribe,
    stopRenewing: api.stopRenewing,
    end: api.end,
    breakDown: () => void (api.state.down = true),
  };
});

testRevenueCat("the local RevenueCat", () => {
  const local = createLocalRevenueCat();
  return {
    revenueCat: local.revenueCat,
    subscribe: local.subscribe,
    stopRenewing: local.stopRenewing,
    end: local.end,
    breakDown: () => void (local.unreachable = true),
  };
});

test("asks RevenueCat for the account's active entitlements with the secret key", async () => {
  const api = revenueCatApi();
  await api.revenueCat.entitlement("account/1");
  expect(api.requests[0]?.url).toBe(
    "https://api.revenuecat.com/v2/projects/proj1/customers/account%2F1/active_entitlements",
  );
  expect(api.requests[0]?.headers.get("authorization")).toBe("Bearer sk_test");
});

test("another entitlement alone is not a subscription", async () => {
  const api = revenueCatApi();
  api.customers.set("a", {
    entitlements: [{ entitlement_id: "entl_other", expires_at: null }],
    subscriptions: [],
  });
  expect(await api.revenueCat.entitlement("a")).toEqual({ active: false, expiresAt: null });
});

test("an unexpected answer or no connection is a failed check", async () => {
  const unexpected = createRevenueCat(project, async () => Response.json({ unexpected: true }));
  await expect(unexpected.entitlement("a")).rejects.toMatchObject({
    code: "subscription_check_failed",
  });
  const offline = createRevenueCat(project, async () => {
    throw new TypeError("fetch failed");
  });
  await expect(offline.entitlement("a")).rejects.toMatchObject({
    code: "subscription_check_failed",
  });
});

test("a slow answer stops after five seconds and never counts as unsubscribed", async () => {
  const timeLimit = new AbortController();
  const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeLimit.signal);
  const slow = createRevenueCat(
    project,
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(timeLimit.signal.reason));
      }),
  );
  const save = vi.fn(async () => {});
  const lapsed = confirmedLapsed(
    {
      store: {
        existingAccounts: async (ids) => [...ids],
        get: async () => ({
          active: true,
          expiresAt: "2026-12-01T00:00:00.000Z",
          checkedAt: "2026-11-01T00:00:00.000Z",
        }),
        save,
        rememberReader: async () => {},
      },
      revenueCat: slow,
      now: () => "2026-12-02T00:00:00.000Z",
    },
    "a",
  );
  await vi.waitFor(() => expect(timeout).toHaveBeenCalledWith(5_000));
  timeLimit.abort();
  await expect(lapsed).resolves.toBe(false);
  expect(save).not.toHaveBeenCalled();
  timeout.mockRestore();
});

test("forgetting a customer cancels a renewing web subscription, then deletes the customer", async () => {
  const api = revenueCatApi();
  api.subscribe("web-buyer", "2027-01-01T00:00:00.000Z", "web");
  await forgetCustomer(api.revenueCat, "web-buyer");
  expect(api.requests.map(({ method, url }) => `${method} ${new URL(url).pathname}`)).toEqual([
    "GET /v2/projects/proj1/customers/web-buyer/subscriptions",
    "POST /v2/projects/proj1/subscriptions/sub-web-buyer/actions/cancel",
    "DELETE /v2/projects/proj1/customers/web-buyer",
  ]);
});

test("forgetting a customer leaves App Store subscriptions to the App Store", async () => {
  const local = createLocalRevenueCat();
  local.subscribe("phone-buyer", "2027-01-01T00:00:00.000Z", "app_store");
  await forgetCustomer(local.revenueCat, "phone-buyer");
  expect(local.cancelled.size).toBe(0);
  expect(local.deleted).toEqual(["phone-buyer"]);
});

test("SET-1: when RevenueCat can't name the plan, Account still learns the store, renewal and link", async () => {
  const api = revenueCatApi();
  api.subscribe("unnamed", "2027-01-01T00:00:00.000Z");
  const [subscription] = api.customers.get("unnamed")?.subscriptions ?? [];
  if (subscription) subscription.product_id = "prod-without-access";
  expect(await subscriptionManagement(api.revenueCat, "unnamed")).toEqual({
    store: "app_store",
    renews: true,
    url: "https://apps.apple.com/account/subscriptions",
    plan: null,
    trial: false,
  });
});

test("asks RevenueCat for a product's plan once", async () => {
  const api = revenueCatApi();
  api.subscribe("monthly-once", "2027-01-01T00:00:00.000Z", "web", false, "monthly");
  const [subscription] = await api.revenueCat.subscriptions("monthly-once");
  const productId = subscription?.productId ?? "";
  expect(await api.revenueCat.plan(productId)).toBe("monthly");
  expect(await api.revenueCat.plan(productId)).toBe("monthly");
  const productRequests = api.requests.filter(({ url }) => url.includes("/products/"));
  expect(productRequests).toHaveLength(1);
});
