import { expect, test } from "vitest";
import { revenueCatEntitlement } from "./revenuecat.ts";

const project = { apiKey: "sk_test", projectId: "proj1", entitlementId: "entl_pro" };

function answering(status: number, body: unknown) {
  const requests: Request[] = [];
  const request: typeof fetch = async (input, init) => {
    requests.push(new Request(input, init));
    return Response.json(body, { status });
  };
  return { requests, check: revenueCatEntitlement(project, request) };
}

test("asks RevenueCat for the account's active entitlements with the secret key", async () => {
  const { requests, check } = answering(200, { items: [] });
  await check("account/1");
  expect(requests[0]?.url).toBe(
    "https://api.revenuecat.com/v2/projects/proj1/customers/account%2F1/active_entitlements",
  );
  expect(requests[0]?.headers.get("authorization")).toBe("Bearer sk_test");
});

test("an active Tastik Pro entitlement is active until it expires", async () => {
  const { check } = answering(200, {
    items: [
      { entitlement_id: "entl_other", expires_at: null, object: "customer.active_entitlement" },
      {
        entitlement_id: "entl_pro",
        expires_at: 1796275422069,
        object: "customer.active_entitlement",
      },
    ],
  });
  expect(await check("a")).toEqual({ active: true, expiresAt: "2026-12-03T05:23:42.069Z" });
});

test("another entitlement or a customer RevenueCat has never seen is not a subscription", async () => {
  expect(
    await answering(200, { items: [{ entitlement_id: "entl_other", expires_at: null }] }).check(
      "a",
    ),
  ).toEqual({ active: false, expiresAt: null });
  expect(
    await answering(404, { type: "resource_missing", object: "error" }).check("unknown"),
  ).toEqual({ active: false, expiresAt: null });
});

test("a RevenueCat outage is a failed check, never a missing subscription", async () => {
  await expect(answering(500, { type: "server_error" }).check("a")).rejects.toMatchObject({
    code: "subscription_check_failed",
  });
  await expect(answering(200, { unexpected: true }).check("a")).rejects.toMatchObject({
    code: "subscription_check_failed",
  });
  const offline = revenueCatEntitlement(project, async () => {
    throw new TypeError("fetch failed");
  });
  await expect(offline("a")).rejects.toMatchObject({ code: "subscription_check_failed" });
});
