import { expect, test } from "vitest";
import { createLocalCapshugClient } from "../../medicines/adapters/local.ts";
import { testCapshugSubscription } from "./testing.ts";

const newId = () => crypto.randomUUID();
const now = () => "2026-12-04T10:00:00.000Z";
const timeZone = () => "America/Sao_Paulo";

testCapshugSubscription("in-memory subscription", async () => {
  const client = createLocalCapshugClient({ newId, now, timeZone, subscribed: false });
  return {
    client,
    subscribe: (plan) =>
      client.subscribe({
        plan: plan?.plan ?? "yearly",
        trial: plan?.trial,
        until: "2027-01-04T10:00:00.000Z",
      }),
    lapse: client.lapse,
  };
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
    plan: null,
    trial: false,
  });
});

test("a subscription can carry the date its period ends, and loses it when it lapses", async () => {
  const subscribedUntil = "2027-01-04T10:00:00.000Z";
  const client = createLocalCapshugClient({ newId, subscribedUntil });
  expect(await client.subscription()).toEqual({ active: true, expiresAt: subscribedUntil });
  client.lapse();
  expect(await client.subscription()).toEqual({ active: false, expiresAt: null });
});

test("SYS-3: the widget's snapshot says Take needs a subscription once it lapses", async () => {
  const client = createLocalCapshugClient({ newId, now, timeZone });
  expect(await client.widgetSnapshot()).toMatchObject({ subscriptionRequired: false });
  client.lapse();
  expect(await client.widgetSnapshot()).toMatchObject({ subscriptionRequired: true });
});
