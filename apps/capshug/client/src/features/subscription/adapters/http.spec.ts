import { aiAllowed } from "@quintal/ai/client/testing";
import { createTestApp } from "@capshug/server/testing";
import {
  testSubscriptionClient,
  type SubscriptionSetup,
} from "@quintal/subscriptions/client/testing";
import type { CreateMedicine } from "@capshug/contracts";
import { memorySessionStore } from "@quintal/auth/client";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createCapshugClient } from "../../medicines/adapters/http.ts";
import type { CapshugClient } from "../../../client.ts";
import { asNeeded, daily } from "../../../testing.ts";
import { rejectsWith } from "../../account/adapters/testing.ts";

const url = "http://capshug.test";
const start = Date.parse("2026-12-04T10:00:00.000Z");
let server: Awaited<ReturnType<typeof createTestApp>>;
let now = start;

beforeAll(async () => {
  server = await createTestApp({ now: () => new Date(now).toISOString() });
});

beforeEach(async () => {
  now = start;
  await server.reset();
  server.store.subscribeEveryone = false;
});

afterAll(async () => server?.dispose());

async function signedIn(email = "ana@example.com") {
  const client = createCapshugClient(url, {
    fetch: server.fetch,
    session: memorySessionStore(),
    language: "en",
    newId: () => crypto.randomUUID(),
    timeZone: () => "America/Sao_Paulo",
  });
  const session = await client.signUp({ email, password: "correct horse battery" });
  return { client, accountId: session.account.id };
}

const minutes = (count: number) => count * 60 * 1000;

async function signedInWithoutSubscription(): Promise<SubscriptionSetup<CapshugClient>> {
  const { client, accountId } = await signedIn();
  const periodEnd = start + minutes(60);
  return {
    client,
    subscribe: (plan) =>
      server.store.subscribe(
        accountId,
        new Date(periodEnd).toISOString(),
        "app_store",
        plan?.trial,
        plan?.plan,
      ),
    lapse: () => {
      server.store.subscribers.delete(accountId);
      now = periodEnd + minutes(1);
    },
  };
}

const today = "2026-12-04";

function losartana(client: CapshugClient): CreateMedicine {
  return {
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 30,
    schedules: [daily(client.newId(), ["08:00", "20:00"])],
  };
}

test("SUB-1: an account without a subscription reads its medicines but can't add one", async () => {
  const { client } = await signedInWithoutSubscription();
  expect(await client.subscription()).toEqual({ active: false, expiresAt: null });
  expect(await client.listMedicines()).toEqual([]);
  expect((await client.day(today)).groups).toEqual([]);
  await rejectsWith(client.createMedicine(losartana(client)), 402, "subscription_required");
  await rejectsWith(
    client.draftMedicines({ text: "Losartana 50 mg às 8h" }, aiAllowed),
    402,
    "subscription_required",
  );
});

test("SUB-12: after a subscription lapses, Today, Medicines, History, medicine activity, reports and badges still read, and every change asks for a subscription", async () => {
  const { client, subscribe, lapse } = await signedInWithoutSubscription();
  await subscribe();
  const made = await client.createMedicine(losartana(client));
  const [morning, evening] = (await client.day(today)).groups.flatMap(({ doses }) => doses);
  const taken = await client.takeDoses({
    doses: [{ id: morning!.id, version: morning!.version }],
    takenAt: "2026-12-04T11:00:00.000Z",
  });
  const refillId = client.newId();
  await client.recordStock(made.id, { id: refillId, kind: "refill", quantity: 30 });
  await lapse();
  expect(await client.subscription()).toEqual({ active: false, expiresAt: null });

  const [medicine] = await client.listMedicines();
  expect(medicine).toMatchObject({ name: "Losartana", stock: 59 });
  expect(await client.day(today)).toMatchObject({
    groups: [{ doses: [{ id: evening!.id, status: "pending" }] }],
    done: [{ id: morning!.id, status: "taken" }],
    remindersStopOn: "2027-01-03",
    remindersStopReason: "plan_ended",
  });
  expect(await client.history(today)).toMatchObject({
    doses: [{ id: morning!.id }, { id: evening!.id }],
    refills: [{ id: refillId, quantity: 30 }],
  });
  expect(await client.medicineActivity(made.id)).toMatchObject({
    doses: [{ id: morning!.id, status: "taken" }],
    refills: [{ id: refillId, quantity: 30 }],
  });
  expect((await client.report({ period: "week" })).outcomes).toMatchObject({ onTime: 1 });
  expect((await client.reportPdf({ period: "week", language: "en" })).byteLength).toBeGreaterThan(
    0,
  );
  expect((await client.achievements()).progress.takenTotal.current).toBe(1);

  const morningNow = taken.doses[0]!;
  const eveningNow = { id: evening!.id, version: evening!.version };
  for (const change of [
    () => client.createMedicine(losartana(client)),
    () => client.draftMedicines({ text: "Dipirona 500 mg" }, aiAllowed),
    () => client.updateMedicine(made.id, { version: made.version, name: "Losartan" }),
    () => client.deleteMedicine(made.id),
    () => client.pauseMedicine(made.id, { until: null }),
    () => client.resumeMedicine(made.id),
    () => client.archiveMedicine(made.id),
    () => client.restoreMedicine(made.id),
    () => client.setCourseEnd(made.id, { courseEndsAt: null, courseEndsAtStock: 5 }),
    () => client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 10 }),
    () => client.takeDoses({ doses: [eveningNow] }),
    () => client.skipDoses({ doses: [eveningNow] }),
    () => client.undoDoses({ doses: [{ id: morningNow.id, version: morningNow.version }] }),
    () => client.takeAsNeeded(made.id, { id: client.newId(), amount: 1 }),
    () => client.editDose(morningNow.id, { version: morningNow.version, status: "skipped" }),
    () => client.deleteDoses({ doses: [eveningNow] }),
    () => client.editRefill(refillId, { quantity: 20 }),
    () => client.deleteRefill(refillId),
  ]) {
    await rejectsWith(change(), 402, "subscription_required");
  }
  expect(await client.listMedicines()).toEqual([medicine]);
});

testSubscriptionClient(signedInWithoutSubscription, rejectsWith);

const dipirona = (client: Awaited<ReturnType<typeof signedIn>>["client"]) =>
  client.createMedicine({
    id: client.newId(),
    name: "Dipirona",
    form: "pill",
    schedules: [asNeeded(client.newId())],
  });

test("changes stop when the period ends and resume within a minute of a renewal", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(5)).toISOString());
  await dipirona(client);
  now = start + minutes(6);
  server.store.end(accountId);
  await rejectsWith(dipirona(client), 402, "subscription_required");
  server.store.subscribe(accountId, new Date(start + minutes(12)).toISOString());
  await rejectsWith(dipirona(client), 402, "subscription_required");
  now += minutes(1);
  await dipirona(client);
  expect(await client.listMedicines()).toHaveLength(2);
});

test("SUB-5: a lifetime purchase is active with no end, and changes keep going years later", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribe(accountId, null);
  expect(await client.subscription()).toEqual({ active: true, expiresAt: null });
  await dipirona(client);
  now = Date.parse("2031-12-04T10:00:00.000Z");
  await dipirona(client);
  expect(await client.listMedicines()).toHaveLength(2);
  expect(server.store.checks).toBe(1);
});

test("reading never asks the store", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  expect(await client.listMedicines()).toEqual([]);
  await client.day("2026-12-04");
  await client.history("2026-12-04");
  await client.report({ period: "month" });
  await client.reportPdf({ period: "month", language: "pt-BR" });
  expect(server.store.checks).toBe(0);
});

test("SUB-8: a store outage answers that the check failed, never the paywall", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  await rejectsWith(dipirona(client), 503, "subscription_check_failed");
  await rejectsWith(
    client.draftMedicines({ text: "Dipirona 500 mg" }, aiAllowed),
    503,
    "subscription_check_failed",
  );
  await rejectsWith(client.subscription(), 503, "subscription_check_failed");
  await rejectsWith(client.subscriptionManagement(), 503, "subscription_check_failed");
});

test("a subscriber keeps changing their medicines through a store outage until the period ends", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribers.set(accountId, new Date(start + minutes(60)).toISOString());
  await dipirona(client);
  server.store.unreachable = true;
  await dipirona(client);
  expect(await client.listMedicines()).toHaveLength(2);
});

test("ACC-6: deleting a web subscriber's account stops the renewal, deletes the RevenueCat customer and the remembered subscription", async () => {
  const { client, accountId } = await signedIn();
  server.store.subscribe(accountId, new Date(start + minutes(60)).toISOString(), "web");
  await dipirona(client);
  expect(await server.rowsIn("subscriptions")).toBe(1);
  expect(await client.subscriptionManagement()).toMatchObject({ store: "web", renews: true });
  await client.deleteAccount();
  expect([...server.store.cancelled]).toEqual([`local-${accountId}`]);
  expect(server.store.deleted).toEqual([accountId]);
  expect(await server.rowsIn("subscriptions")).toBe(0);
  expect(await server.rowsIn("medicines")).toBe(0);
});

test("deleting an account goes through while RevenueCat is down", async () => {
  const { client } = await signedIn();
  server.store.unreachable = true;
  await client.deleteAccount();
  expect(await server.rowsIn("user")).toBe(0);
});
