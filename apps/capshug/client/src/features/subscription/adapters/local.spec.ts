import { expect, test } from "vitest";
import { createLocalCapshugClient } from "../../medicines/adapters/local.ts";
import { testCapshugSubscription } from "./testing.ts";

const newId = () => crypto.randomUUID();
const now = () => "2026-12-04T10:00:00.000Z";
const timeZone = () => "America/Sao_Paulo";

testCapshugSubscription("in-memory subscription", async () => {
  const client = createLocalCapshugClient({ newId, now, timeZone, subscribed: false });
  return { client, subscribe: client.subscribe, lapse: client.lapse };
});

test("starts subscribed so screens can be built without the paywall", async () => {
  const client = createLocalCapshugClient({ newId });
  expect(await client.subscription()).toEqual({ active: true, expiresAt: null });
  expect(await client.listMedicines()).toEqual([]);
});

test("a subscription bought on the web is managed in RevenueCat's portal", async () => {
  const client = createLocalCapshugClient({ newId, subscribedThrough: "web" });
  expect(await client.subscriptionManagement()).toEqual({
    store: "web",
    renews: true,
    url: "https://portal.revenuecat.local/subscription",
  });
});
