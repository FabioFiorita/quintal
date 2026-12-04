import { expect, test } from "vitest";
import { createRevenueCat } from "./revenuecat.ts";
import { createLocalRevenueCat } from "./local.ts";
import { testRevenueCat } from "./testing.ts";

const project = { apiKey: "sk_test", projectId: "proj1", entitlementId: "entl_pro" };

function revenueCatApi() {
  const customers = new Map<string, { entitlement_id: string; expires_at: number | null }[]>();
  const requests: Request[] = [];
  const state = { down: false };
  const request: typeof fetch = async (input, init) => {
    const incoming = new Request(input, init);
    requests.push(incoming);
    if (state.down) return Response.json({ type: "server_error" }, { status: 500 });
    const path = new URL(incoming.url).pathname;
    const match = /^\/v2\/projects\/proj1\/customers\/([^/]+)\/active_entitlements$/.exec(path);
    const items = match ? customers.get(decodeURIComponent(match[1] ?? "")) : undefined;
    if (!items)
      return Response.json({ type: "resource_missing", object: "error" }, { status: 404 });
    return Response.json({ items, object: "list" });
  };
  return { customers, requests, state, revenueCat: createRevenueCat(project, request) };
}

testRevenueCat("RevenueCat's REST API", () => {
  const api = revenueCatApi();
  return {
    revenueCat: api.revenueCat,
    subscribe: (accountId, expiresAt) =>
      api.customers.set(accountId, [
        { entitlement_id: "entl_other", expires_at: null },
        {
          entitlement_id: "entl_pro",
          expires_at: expiresAt === null ? null : Date.parse(expiresAt),
        },
      ]),
    breakDown: () => void (api.state.down = true),
  };
});

testRevenueCat("the local RevenueCat", () => {
  const local = createLocalRevenueCat();
  return {
    revenueCat: local.revenueCat,
    subscribe: local.subscribe,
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
  api.customers.set("a", [{ entitlement_id: "entl_other", expires_at: null }]);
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
