import { createTestApp } from "@capshug/server/testing";
import { memorySessionStore } from "@quintal/auth/client";
import { waitsOnThePhone } from "@quintal/api/client";
import { onlineManager, type MutationOptions, type QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import type { CapshugClient } from "../../client.ts";
import { CapshugApiError, CapshugOfflineError } from "../../errors.ts";
import { sessionQueryOptions, signOutMutationOptions } from "../account/session.ts";
import { dayQueryOptions } from "../doses/day.ts";
import { skipDosesMutationOptions } from "../doses/skip-doses.ts";
import { snoozeDosesMutationOptions } from "../doses/snooze-doses.ts";
import { takeAsNeededMutationOptions } from "../doses/take-as-needed.ts";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { undoDosesMutationOptions } from "../doses/undo-doses.ts";
import { legacySeed } from "../imports/adapters/testing.ts";
import { legacyImportReceiptQueryOptions } from "../imports/legacy-import-receipt.ts";
import { createCapshugClient } from "../medicines/adapters/http.ts";
import { daily } from "../medicines/adapters/testing.ts";
import { medicinesQueryOptions } from "../medicines/medicines.ts";
import { updateMedicineMutationOptions } from "../medicines/update-medicine.ts";
import { subscriptionQueryOptions } from "../subscription/subscription.ts";
import { keepOffline } from "./persist.ts";
import { createCapshugQueryClient } from "./query-client.ts";
import { memoryOfflineStorage } from "./testing.ts";

const today = "2026-12-04";
const clock = { now: "2026-12-04T10:00:00.000Z" };
let server: Awaited<ReturnType<typeof createTestApp>>;
let client: CapshugClient;
let queryClient: QueryClient;
let takesHeld: Promise<void> | null = null;

beforeAll(async () => {
  server = await createTestApp({ now: () => clock.now });
});

afterAll(async () => server?.dispose());

beforeEach(async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.reset();
  client = createCapshugClient("http://capshug.test", {
    fetch: async (input, init) => {
      if (takesHeld && new Request(input, init).url.endsWith("/doses/take")) await takesHeld;
      return server.fetch(input, init);
    },
    session: memorySessionStore(),
    language: "en",
    newId: () => crypto.randomUUID(),
    timeZone: () => "America/Sao_Paulo",
  });
  await client.signUp({ email: "ana@example.com", password: "correct horse battery" });
  queryClient = createCapshugQueryClient(client);
});

afterEach(() => {
  takesHeld = null;
  vi.useRealTimers();
  onlineManager.setOnline(true);
  queryClient.clear();
});

function run<Data, Variables, Context>(
  options: MutationOptions<Data, Error, Variables, Context>,
  variables: Variables,
) {
  return queryClient.getMutationCache().build(queryClient, options).execute(variables);
}

async function medicineWithTwoDoses() {
  const made = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 10,
    schedules: [daily(client.newId(), ["08:00", "20:00"])],
  });
  await queryClient.fetchQuery(sessionQueryOptions(client));
  const day = await queryClient.fetchQuery(dayQueryOptions(client, today));
  const [morning, evening] = day.groups.flatMap(({ doses }) => doses);
  return { made, morning: morning!, evening: evening! };
}

test.each([
  { active: false, imported: false },
  { active: false, imported: true },
  { active: true, imported: true },
])(
  "offline reopen keeps access until sign-out (active: $active, imported: $imported)",
  async ({ active, imported }) => {
    server.store.subscribeEveryone = active;
    const storage = memoryOfflineStorage();
    const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
    if (imported) await client.importLegacyData(legacySeed);
    await queryClient.fetchQuery(sessionQueryOptions(client));
    const receipt = legacyImportReceiptQueryOptions(client);
    const subscription = subscriptionQueryOptions(client);
    const lastPlan = await queryClient.fetchQuery(subscription);
    expect(lastPlan.active).toBe(active);
    const lastReceipt = await queryClient.fetchQuery(receipt);
    await vi.waitFor(() =>
      expect(storage.saved()?.clientState.queries.map(({ queryKey }) => queryKey)).toContainEqual(
        receipt.queryKey,
      ),
    );
    stop();
    queryClient.clear();

    onlineManager.setOnline(false);
    queryClient = createCapshugQueryClient(client);
    const stopReopened = await keepOffline(queryClient, storage, { throttleTime: 0 });
    expect(queryClient.getQueryData(receipt.queryKey)).toEqual(lastReceipt);
    expect(queryClient.getQueryData(subscription.queryKey)).toEqual(lastPlan);
    onlineManager.setOnline(true);
    await run(signOutMutationOptions(client), undefined);
    expect(queryClient.getQueryData(receipt.queryKey)).toBeUndefined();
    expect(queryClient.getQueryData(subscription.queryKey)).toBeUndefined();
    stopReopened();
  },
);

test("PLT-14: a dose taken offline shows as taken, waits on the phone, and is sent at the time it was taken", async () => {
  const { made, morning } = await medicineWithTwoDoses();
  const storage = memoryOfflineStorage();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  onlineManager.setOnline(false);
  const takenAt = "2026-12-04T11:03:00.000Z";
  void run(takeDosesMutationOptions(client), {
    doses: [{ id: morning.id, version: morning.version }],
    takenAt,
  }).catch(() => undefined);

  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  const shown = queryClient.getQueryData(dayQueryOptions(client, today).queryKey);
  expect(shown?.done).toMatchObject([
    { id: morning.id, status: "taken", takenAt, timing: "on_time" },
  ]);
  expect(shown?.left).toBe(1);
  stop();
  queryClient.clear();

  clock.now = "2026-12-04T13:00:00.000Z";
  onlineManager.setOnline(true);
  const reopened = createCapshugQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
  stopReopened();
  expect(reopened.getQueryState(dayQueryOptions(client, today).queryKey)?.isInvalidated).toBe(true);
  reopened.clear();
  expect((await client.day(today)).done).toMatchObject([
    { id: morning.id, status: "taken", takenAt },
  ]);
  expect((await client.listMedicines()).find(({ id }) => id === made.id)?.stock).toBe(9);
});

test("PLT-14: a dose kept on the phone still waits after the app reopens, until the server has it", async () => {
  const { morning } = await medicineWithTwoDoses();
  const storage = memoryOfflineStorage();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  onlineManager.setOnline(false);
  void run(takeDosesMutationOptions(client), {
    doses: [{ id: morning.id, version: morning.version }],
    takenAt: "2026-12-04T11:03:00.000Z",
  }).catch(() => undefined);
  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  stop();
  queryClient.clear();

  let answer = () => {};
  takesHeld = new Promise((resolve) => (answer = resolve));
  onlineManager.setOnline(true);
  const reopened = createCapshugQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  const waiting = () => reopened.getMutationCache().findAll({ predicate: waitsOnThePhone });
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(1));
  expect(waiting()).toHaveLength(1);
  answer();
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
  expect(waiting()).toHaveLength(0);
  stopReopened();
  reopened.clear();
});

test("PLT-14 and TOD-9: a snooze tapped offline waits on the phone, and the reminder comes back counted from the tap", async () => {
  const { morning } = await medicineWithTwoDoses();
  clock.now = "2026-12-04T11:01:00.000Z";
  const storage = memoryOfflineStorage();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  onlineManager.setOnline(false);
  const snoozedAt = "2026-12-04T11:01:00.000Z";
  void run(snoozeDosesMutationOptions(client), {
    doses: [{ id: morning.id, version: morning.version }],
    minutes: 15,
    snoozedAt,
  }).catch(() => undefined);

  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  const shown = queryClient.getQueryData(dayQueryOptions(client, today).queryKey);
  expect(shown?.groups.flatMap(({ doses }) => doses)).toContainEqual(
    expect.objectContaining({ id: morning.id, snoozedUntil: "2026-12-04T11:16:00.000Z" }),
  );
  stop();
  queryClient.clear();

  clock.now = "2026-12-04T11:10:00.000Z";
  onlineManager.setOnline(true);
  const reopened = createCapshugQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
  stopReopened();
  reopened.clear();
  expect((await client.day(today)).groups.flatMap(({ doses }) => doses)).toContainEqual(
    expect.objectContaining({ id: morning.id, snoozedUntil: "2026-12-04T11:16:00.000Z" }),
  );
});

test("SCH-11 and PLT-14: an as-needed dose taken offline waits on the phone and is sent at the time it was taken", async () => {
  const made = await client.createMedicine({
    id: client.newId(),
    name: "Dipirona",
    form: "pill",
    stock: 10,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
  });
  await queryClient.fetchQuery(sessionQueryOptions(client));
  await queryClient.fetchQuery(medicinesQueryOptions(client));
  await queryClient.fetchQuery(dayQueryOptions(client, today));
  const storage = memoryOfflineStorage();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  onlineManager.setOnline(false);
  const takenAt = "2026-12-04T10:00:00.000Z";
  const dose = { id: client.newId(), amount: 2, takenAt };
  void run(takeAsNeededMutationOptions(client), { medicineId: made.id, dose }).catch(
    () => undefined,
  );

  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  expect(queryClient.getQueryData(dayQueryOptions(client, today).queryKey)?.done).toMatchObject([
    { id: dose.id, source: "as_needed", amount: 2, takenAt },
  ]);
  stop();
  queryClient.clear();

  clock.now = "2026-12-04T13:00:00.000Z";
  onlineManager.setOnline(true);
  const reopened = createCapshugQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
  stopReopened();
  reopened.clear();
  expect((await client.day(today)).done).toMatchObject([
    { id: dose.id, source: "as_needed", amount: 2, takenAt },
  ]);
  expect((await client.listMedicines()).find(({ id }) => id === made.id)?.stock).toBe(8);
});

test("a skip waits offline too", async () => {
  const { evening } = await medicineWithTwoDoses();
  onlineManager.setOnline(false);
  const skip = run(skipDosesMutationOptions(client), {
    doses: [{ id: evening.id, version: evening.version }],
  });
  await vi.waitFor(() => expect(queryClient.isMutating()).toBe(1));
  onlineManager.setOnline(true);
  expect((await skip).doses).toMatchObject([{ id: evening.id, status: "skipped" }]);
});

test("a Take undone offline stays undone after the app reopens and sends both", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(clock.now) });
  const { made, morning } = await medicineWithTwoDoses();
  await queryClient.fetchQuery(medicinesQueryOptions(client));
  const storage = memoryOfflineStorage();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  const stock = () =>
    queryClient
      .getQueryData(medicinesQueryOptions(client).queryKey)
      ?.find(({ id }) => id === made.id)?.stock;
  onlineManager.setOnline(false);
  const { id, version } = morning;
  void run(takeDosesMutationOptions(client), {
    doses: [{ id, version }],
    takenAt: clock.now,
  }).catch(() => undefined);
  await vi.waitFor(() => expect(stock()).toBe(9));
  void run(undoDosesMutationOptions(client), {
    doses: [{ id, version: version + 1 }],
  }).catch(() => undefined);
  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(2));
  expect(queryClient.getQueryData(dayQueryOptions(client, today).queryKey)?.left).toBe(2);
  expect(stock()).toBe(10);
  stop();
  queryClient.clear();

  onlineManager.setOnline(true);
  const reopened = createCapshugQueryClient(client);
  const stopReopened = await keepOffline(reopened, storage, { throttleTime: 0 });
  await vi.waitFor(() => expect(reopened.isMutating()).toBe(0));
  stopReopened();
  reopened.clear();
  const day = await client.day(today);
  expect(day.done).toEqual([]);
  expect(day.left).toBe(2);
  expect((await client.listMedicines()).find((medicine) => medicine.id === made.id)?.stock).toBe(
    10,
  );
});

test("a dose changed on another device puts Today back and marks it to load the other device's answer", async () => {
  const { morning } = await medicineWithTwoDoses();
  await client.skipDoses({ doses: [{ id: morning.id, version: morning.version }] });
  const taking = run(takeDosesMutationOptions(client), {
    doses: [{ id: morning.id, version: morning.version }],
    takenAt: clock.now,
  });
  await expect(taking).rejects.toMatchObject({ status: 409, body: { error: "dose_changed" } });
  const { queryKey } = dayQueryOptions(client, today);
  expect(queryClient.getQueryData(queryKey)?.done).toEqual([]);
  expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
  const reloaded = await queryClient.fetchQuery(dayQueryOptions(client, today));
  expect(reloaded.done).toMatchObject([{ id: morning.id, status: "skipped" }]);
});

test("an edit made on an old version answers medicine_changed and marks the medicines to load again", async () => {
  const { made } = await medicineWithTwoDoses();
  await queryClient.fetchQuery(medicinesQueryOptions(client));
  await client.updateMedicine(made.id, { version: made.version, name: "Losartana potássica" });
  const editing = run(updateMedicineMutationOptions(client), {
    medicineId: made.id,
    changes: { version: made.version, name: "Lost edit" },
  });
  await expect(editing).rejects.toBeInstanceOf(CapshugApiError);
  await expect(editing).rejects.toMatchObject({ status: 409, body: { error: "medicine_changed" } });
  const { queryKey } = medicinesQueryOptions(client);
  expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
  expect(await queryClient.fetchQuery(medicinesQueryOptions(client))).toMatchObject([
    { id: made.id, name: "Losartana potássica", version: 2 },
  ]);
});

type TestStorage = ReturnType<typeof memoryOfflineStorage>;

async function takeWaitingOnThePhone(storage: TestStorage) {
  const { morning } = await medicineWithTwoDoses();
  await queryClient.fetchQuery(medicinesQueryOptions(client));
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  onlineManager.setOnline(false);
  void run(takeDosesMutationOptions(client), {
    doses: [{ id: morning.id, version: morning.version }],
    takenAt: clock.now,
  }).catch(() => undefined);
  await vi.waitFor(() => expect(storage.saved()?.clientState.mutations).toHaveLength(1));
  return stop;
}

function expectNothingOfTheAccountSaved(storage: TestStorage) {
  const saved = storage.saved()?.clientState;
  expect(saved?.mutations).toEqual([]);
  expect(saved?.queries.map(({ queryKey }) => queryKey[1])).not.toContain("day");
  expect(saved?.queries.map(({ queryKey }) => queryKey[1])).not.toContain("medicines");
}

test("signing out forgets Today, the medicines and the doses still waiting on the phone", async () => {
  const storage = memoryOfflineStorage();
  const stop = await takeWaitingOnThePhone(storage);
  await expect(run(signOutMutationOptions(client), undefined)).rejects.toBeInstanceOf(
    CapshugOfflineError,
  );
  await vi.waitFor(() => expectNothingOfTheAccountSaved(storage));
  stop();
});

test("when the server says nobody is signed in, Today and the doses still waiting on the phone go", async () => {
  const storage = memoryOfflineStorage();
  const stop = await takeWaitingOnThePhone(storage);
  await client.signOut();
  await expect(
    queryClient.fetchQuery({
      ...medicinesQueryOptions(client),
      staleTime: 0,
      networkMode: "always",
    }),
  ).rejects.toMatchObject({ status: 401, body: { error: "not_signed_in" } });
  expect(queryClient.getQueryData(sessionQueryOptions(client).queryKey)).toBeNull();
  await vi.waitFor(() => expectNothingOfTheAccountSaved(storage));
  stop();
});

test("a Take refused because the session ended leaves no day or medicines on the phone", async () => {
  const { morning } = await medicineWithTwoDoses();
  await queryClient.fetchQuery(medicinesQueryOptions(client));
  const storage = memoryOfflineStorage();
  const stop = await keepOffline(queryClient, storage, { throttleTime: 0 });
  await client.signOut();
  await expect(
    run(takeDosesMutationOptions(client), {
      doses: [{ id: morning.id, version: morning.version }],
      takenAt: clock.now,
    }),
  ).rejects.toMatchObject({ status: 401, body: { error: "not_signed_in" } });
  expect(queryClient.getQueryData(sessionQueryOptions(client).queryKey)).toBeNull();
  expect(queryClient.getQueryData(dayQueryOptions(client, today).queryKey)).toBeUndefined();
  expect(queryClient.getQueryData(medicinesQueryOptions(client).queryKey)).toBeUndefined();
  await vi.waitFor(() => expectNothingOfTheAccountSaved(storage));
  stop();
});
