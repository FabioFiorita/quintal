import type {
  CreateMedicine,
  Achievements,
  History,
  LegacyImportPayload,
  LegacyImportResult,
  LegacyImportStatus,
  Medicine,
  Person,
  RegisterDevice,
  Report,
  Rhythm,
  RhythmProfile,
  Today,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { extractText, getDocumentProxy } from "unpdf";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const evening = "2026-12-04T22:00:00.000Z";
const clock = { now: evening };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = evening;
  await server.reset();
});

const saoPaulo = "America/Sao_Paulo";
const ids = {
  losartana: "10000000-0000-4000-8000-000000000001",
  dipirona: "10000000-0000-4000-8000-000000000002",
  vitamin: "10000000-0000-4000-8000-000000000003",
  antibiotic: "10000000-0000-4000-8000-000000000004",
};

async function signUp(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  const { user } = (await response.json()) as { user: { id: string } };
  return { token: response.headers.get("set-auth-token") ?? "", accountId: user.id };
}

function call(token: string, method: string, path: string, body?: unknown) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function json<T>(response: Response, status = 200) {
  expect(response.status).toBe(status);
  return (await response.json()) as T;
}

const dose = (
  scheduleId: string | null,
  dueAt: string,
  status: "taken" | "skipped" | "missed",
  takenAt?: string,
) => ({ scheduleId, dueAt, amount: 1, status, ...(takenAt ? { takenAt } : {}) });

const fiveSeed = {
  sourceVersion: "5.x",
  timeZone: saoPaulo,
  medicines: [
    {
      name: "Losartana",
      strength: "50 mg",
      form: "pill",
      color: "green",
      status: "active",
      stock: 40,
      schedules: [
        {
          id: ids.losartana,
          kind: "times",
          startsOn: "2026-11-01",
          times: [
            { time: "08:00", amount: 1 },
            { time: "20:00", amount: 1 },
          ],
          every: 1,
          unit: "day",
        },
      ],
      doses: [
        dose(ids.losartana, "2026-12-02T11:00:00.000Z", "taken", "2026-12-02T11:05:00.000Z"),
        dose(ids.losartana, "2026-12-02T23:00:00.000Z", "taken", "2026-12-03T00:30:00.000Z"),
        dose(ids.losartana, "2026-12-03T11:00:00.000Z", "skipped"),
        dose(ids.losartana, "2026-12-03T23:00:00.000Z", "missed"),
        dose(ids.losartana, "2026-12-04T08:00:00-03:00", "taken"),
        dose(ids.losartana, "2026-12-04T11:00:00.000Z", "taken", "2026-12-04T11:20:00.000Z"),
      ],
      refills: [
        {
          quantity: 30,
          priceCents: 2590,
          currency: "BRL",
          occurredAt: "2026-11-30T15:00:00.000Z",
        },
        { quantity: 0, occurredAt: "2026-11-20T15:00:00.000Z" },
      ],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
    {
      name: "Dipirona",
      form: "pill",
      status: "active",
      stock: null,
      schedules: [{ id: ids.dipirona, kind: "as_needed", startsOn: "2026-11-01" }],
      doses: [
        { ...dose(ids.dipirona, "2026-12-03T18:00:00.000Z", "taken"), amount: 2 },
        dose(null, "2026-12-01T12:00:00.000Z", "taken"),
        dose(null, "2026-12-01T13:00:00.000Z", "skipped"),
      ],
      refills: [
        {
          quantity: 20,
          priceCents: 1500,
          currency: "BRL",
          occurredAt: "2026-11-25T15:00:00.000Z",
        },
      ],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
    {
      name: "Vitamina D",
      form: "drops",
      unit: "count",
      status: "paused",
      pausedUntil: "2026-12-10T12:00:00.000Z",
      schedules: [
        {
          id: ids.vitamin,
          kind: "times",
          startsOn: "2026-11-01",
          times: [{ time: "09:00", amount: 5 }],
          every: 1,
          unit: "day",
        },
      ],
      doses: [{ ...dose(ids.vitamin, "2026-12-01T12:00:00.000Z", "taken"), amount: 5 }],
      refills: [],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
    {
      name: "Amoxicilina",
      form: "capsule",
      status: "archived",
      stock: -3,
      courseEndsAt: "2026-10-08T03:00:00.000Z",
      schedules: [
        {
          id: ids.antibiotic,
          kind: "interval",
          startsOn: "2026-10-01",
          everyHours: 8,
          first: { time: "08:00", amount: 1 },
        },
      ],
      doses: [dose(ids.antibiotic, "2026-10-01T11:00:00.000Z", "taken")],
      refills: [],
      createdAt: "2026-10-01T10:00:00.000Z",
    },
  ],
  badges: [
    { badge: "takenTotal10", earnedAt: "2026-11-10T12:00:00.000Z" },
    { badge: "onTimeTotal10", earnedAt: "2026-11-15T12:00:00.000Z" },
    { badge: "takenTotal10", earnedAt: "2026-11-01T12:00:00.000Z" },
  ],
} satisfies LegacyImportPayload;

const fourSeed = {
  sourceVersion: "4.x",
  timeZone: saoPaulo,
  medicines: [
    {
      name: "Atenolol",
      form: "pill",
      status: "active",
      stock: 10,
      schedules: [
        {
          id: ids.losartana,
          kind: "times",
          startsOn: "2026-11-01",
          times: [
            { time: "07:00", amount: 1 },
            { time: "12:00", amount: 1 },
          ],
          every: 1,
          unit: "day",
        },
      ],
      doses: [
        dose(ids.losartana, "2026-12-03T10:00:00.000Z", "taken", "2026-12-03T10:10:00.000Z"),
        dose(ids.losartana, "2026-12-04T10:00:00.000Z", "skipped"),
      ],
      refills: [],
      createdAt: "2026-11-01T12:00:00.000Z",
    },
  ],
  badges: [],
} satisfies LegacyImportPayload;

const fiveReceipt = {
  importedAt: evening,
  sourceVersion: "5.x",
  medicinesCount: 4,
  schedulesCount: 4,
  dosesCount: 9,
  refillsCount: 2,
  badgesCount: 2,
};

const rowTables = [
  "medicines",
  "schedules",
  "pauses",
  "doses",
  "stock_movements",
  "achievements",
  "legacy_imports",
] as const;

async function rowCounts() {
  return Object.fromEntries(
    await Promise.all(rowTables.map(async (table) => [table, await server.rowsIn(table)])),
  );
}

function byName(medicines: Medicine[], name: string) {
  const found = medicines.find((medicine) => medicine.name === name);
  expect(found).toBeDefined();
  return found!;
}

test("IMP-2: a 5.x import brings in medicines, schedules, doses, refills, pauses and badges, and every read shows them", async () => {
  const ana = await signUp();
  expect(await json<LegacyImportStatus>(await call(ana.token, "GET", "/imports/legacy"))).toEqual({
    receipt: null,
  });

  const result = await json<LegacyImportResult>(
    await call(ana.token, "POST", "/imports/legacy", fiveSeed),
    201,
  );
  expect(result).toEqual({ ...fiveReceipt, alreadyImported: false });
  expect(await rowCounts()).toMatchObject({
    medicines: 4,
    schedules: 4,
    pauses: 2,
    achievements: 2,
    legacy_imports: 1,
  });
  expect(await json<LegacyImportStatus>(await call(ana.token, "GET", "/imports/legacy"))).toEqual({
    receipt: fiveReceipt,
  });

  const medicines = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  const losartana = byName(medicines, "Losartana");
  expect(losartana).toMatchObject({
    strength: "50 mg",
    color: "green",
    status: "active",
    stock: 40,
    boxSize: 40,
    lastPrice: { priceCents: 2590, currency: "BRL" },
    nextDoseAt: "2026-12-04T23:00:00.000Z",
    createdVia: "manual",
    createdAt: "2026-11-01T12:00:00.000Z",
  });
  expect(losartana.schedules).toHaveLength(1);
  expect(losartana.schedules[0]!.id).not.toBe(ids.losartana);
  const dipirona = byName(medicines, "Dipirona");
  expect(dipirona).toMatchObject({ stock: null, boxSize: null, nextDoseAt: null });
  expect(byName(medicines, "Vitamina D")).toMatchObject({
    unit: "drop",
    status: "paused",
    pause: { startsAt: "2026-12-04T03:00:00.000Z", endsAt: "2026-12-10T12:00:00.000Z" },
    stock: null,
  });
  const antibiotic = byName(medicines, "Amoxicilina");
  expect(antibiotic).toMatchObject({
    status: "archived",
    stock: 0,
    courseEndsAt: "2026-10-08T03:00:00.000Z",
    nextDoseAt: null,
  });

  for (const medicine of medicines) {
    const movements = await server.movementRows(medicine.id);
    const total = movements.reduce((sum, { quantity }) => sum + quantity, 0);
    expect(Math.round(total * 1000) / 1000).toBe(medicine.stock ?? 0);
  }
  expect(await server.movementRows(losartana.id)).toMatchObject([
    { kind: "adjust", quantity: 13, occurredAt: "2026-11-01T12:00:00.000Z" },
    { kind: "refill", quantity: 30, occurredAt: "2026-11-30T15:00:00.000Z" },
    { kind: "dose", quantity: -1, occurredAt: "2026-12-02T11:05:00.000Z" },
    { kind: "dose", quantity: -1, occurredAt: "2026-12-03T00:30:00.000Z" },
    { kind: "dose", quantity: -1, occurredAt: "2026-12-04T11:00:00.000Z" },
  ]);
  expect(await server.movementRows(dipirona.id)).toMatchObject([
    { kind: "refill", quantity: 20 },
    { kind: "dose", quantity: 0 },
    { kind: "dose", quantity: 0 },
    { kind: "adjust", quantity: -20, occurredAt: evening },
  ]);

  const december2 = await json<History>(await call(ana.token, "GET", "/history?date=2026-12-02"));
  expect(
    december2.doses
      .filter(({ medicineId }) => medicineId === losartana.id)
      .map(({ localDue, status, timing }) => [localDue, status, timing]),
  ).toEqual([
    ["2026-12-02T08:00", "taken", "on_time"],
    ["2026-12-02T20:00", "taken", "late"],
  ]);
  const december3 = await json<History>(await call(ana.token, "GET", "/history?date=2026-12-03"));
  expect(
    december3.doses.map(({ medicineId, localDue, status, source, amount }) => [
      medicineId === losartana.id ? "Losartana" : "Dipirona",
      localDue,
      status,
      source,
      amount,
    ]),
  ).toEqual([
    ["Losartana", "2026-12-03T08:00", "skipped", "schedule", 1],
    ["Dipirona", "2026-12-03T15:00", "taken", "as_needed", 2],
    ["Losartana", "2026-12-03T20:00", "missed", "schedule", 1],
  ]);
  const november30 = await json<History>(await call(ana.token, "GET", "/history?date=2026-11-30"));
  expect(november30.refills).toMatchObject([
    { medicineId: losartana.id, quantity: 30, priceCents: 2590, currency: "BRL" },
  ]);

  const today = await json<Today>(await call(ana.token, "GET", "/today?date=2026-12-04"));
  expect(
    today.done.map(({ medicineId, localDue, status }) => [medicineId, localDue, status]),
  ).toEqual([[losartana.id, "2026-12-04T08:00", "taken"]]);
  expect(today.groups.flatMap(({ doses }) => doses)).toMatchObject([
    { medicineId: losartana.id, localDue: "2026-12-04T20:00", status: "pending" },
  ]);

  const report = await json<Report>(await call(ana.token, "GET", "/reports?period=month"));
  expect(report.outcomes).toMatchObject({
    onTime: 1,
    late: 0,
    skipped: 0,
    missed: 0,
    asNeeded: 0,
  });
  expect(report.spending).toEqual([
    expect.objectContaining({ currency: "BRL", totalCents: 2590 + 1500 }),
  ]);

  const achievements = await json<Achievements>(await call(ana.token, "GET", "/achievements"));
  expect(achievements.earned).toEqual([
    { badge: "takenTotal10", earnedAt: "2026-11-01T12:00:00.000Z" },
    { badge: "onTimeTotal10", earnedAt: "2026-11-15T12:00:00.000Z" },
  ]);
});

test("IMP-2: weekly schedules keep their weekday, so the next doses fall on Monday and Thursday", async () => {
  const ana = await signUp();
  const weekly = (startsOn: string, weekday: number, time: string) => ({
    kind: "times",
    startsOn,
    times: [{ time, amount: 4 }],
    every: 1,
    unit: "week",
    weekdays: [weekday],
  });
  const medicine = (name: string, schedules: unknown[]) => ({
    name,
    form: "pill",
    status: "active",
    stock: null,
    schedules,
    doses: [],
    refills: [],
    createdAt: "2026-10-01T12:00:00.000Z",
  });
  await json<LegacyImportResult>(
    await call(ana.token, "POST", "/imports/legacy", {
      sourceVersion: "5.x",
      timeZone: saoPaulo,
      medicines: [
        medicine("Metotrexato", [
          { id: ids.losartana, ...weekly("2026-10-05", 1, "07:00") },
          { id: ids.dipirona, ...weekly("2026-10-08", 4, "07:00") },
        ]),
        medicine("Vitamina D", [{ id: ids.vitamin, ...weekly("2026-10-05", 1, "08:00") }]),
      ],
      badges: [],
    }),
    201,
  );
  const medicines = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  expect(byName(medicines, "Vitamina D").nextDoseAt).toBe("2026-12-07T11:00:00.000Z");
  expect(byName(medicines, "Metotrexato").schedules).toEqual([
    expect.objectContaining({ weekdays: [1] }),
    expect.objectContaining({ weekdays: [4] }),
  ]);
  clock.now = "2026-12-07T12:00:00.000Z";
  const later = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  expect(byName(later, "Metotrexato").nextDoseAt).toBe("2026-12-10T10:00:00.000Z");
});

test("IMP-3: a 4.x import brings in its medicine and doses with matching counts", async () => {
  const ana = await signUp();
  expect(
    await json<LegacyImportResult>(await call(ana.token, "POST", "/imports/legacy", fourSeed), 201),
  ).toEqual({
    importedAt: evening,
    sourceVersion: "4.x",
    medicinesCount: 1,
    schedulesCount: 1,
    dosesCount: 2,
    refillsCount: 0,
    badgesCount: 0,
    alreadyImported: false,
  });
  const [atenolol] = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  expect(atenolol).toMatchObject({ name: "Atenolol", stock: 10 });
  const day = await json<History>(await call(ana.token, "GET", "/history?date=2026-12-04"));
  expect(day.doses.map(({ localDue, status }) => [localDue, status])).toEqual([
    ["2026-12-04T07:00", "skipped"],
    ["2026-12-04T12:00", "late"],
  ]);

  const today = await json<Today>(await call(ana.token, "GET", "/today?date=2026-12-04"));
  const [late] = today.groups.flatMap(({ doses }) => doses);
  expect(today.groups.flatMap(({ doses }) => doses)).toEqual([late]);
  expect(late).toMatchObject({ localDue: "2026-12-04T12:00", status: "late" });
  await json(
    await call(ana.token, "POST", "/doses/take", {
      doses: [{ id: late!.id, version: late!.version }],
    }),
  );
  expect(await json<Medicine[]>(await call(ana.token, "GET", "/medicines"))).toMatchObject([
    { stock: 9 },
  ]);
});

test("a second import adds nothing and answers the first receipt, whatever it sends", async () => {
  const ana = await signUp();
  await call(ana.token, "POST", "/imports/legacy", fiveSeed);
  const before = await rowCounts();
  clock.now = "2026-12-05T10:00:00.000Z";
  for (const payload of [fiveSeed, fourSeed]) {
    expect(
      await json<LegacyImportResult>(await call(ana.token, "POST", "/imports/legacy", payload)),
    ).toEqual({ ...fiveReceipt, alreadyImported: true });
  }
  expect(await rowCounts()).toEqual(before);
});

test("a save that loses a race with another import adds nothing", async () => {
  const ana = await signUp();
  const first = await json<LegacyImportResult>(
    await call(ana.token, "POST", "/imports/legacy", fourSeed),
    201,
  );
  const [atenolol] = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  const before = await rowCounts();
  const { alreadyImported: _alreadyImported, ...receipt } = first;
  const late = {
    medicine: {
      id: crypto.randomUUID(),
      personId: atenolol!.personId,
      name: "Late",
      activeIngredient: null,
      strength: null,
      form: "pill" as const,
      unit: "count" as const,
      color: "blue" as const,
      notes: "",
      status: "active" as const,
      alert: "notification" as const,
      lowStockDays: 7,
      countsStock: false,
      boxSize: null,
      courseEndsAt: null,
      courseEndsAtStock: null,
      catalogCode: null,
      createdVia: "manual" as const,
      version: 1,
      createdAt: evening,
      updatedAt: evening,
    },
    schedules: [],
    pause: null,
    doses: [],
    movements: [],
  };
  expect(
    await server.imports.saveImport(
      ana.accountId,
      receipt,
      [late],
      [{ badge: "takenTotal10", earnedAt: evening }],
    ),
  ).toBe("already_imported");
  expect(await rowCounts()).toEqual(before);
});

test("an imported routine keeps actionable dose reminders beyond the free month", async ({
  onTestFinished,
}) => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(evening) });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  server.store.subscribeEveryone = false;
  const { token } = await signUp();
  await json(
    await call(token, "POST", "/imports/legacy", {
      ...fiveSeed,
      medicines: fiveSeed.medicines.slice(0, 1),
    }),
    201,
  );
  const day = await json<Today>(await call(token, "GET", "/today?date=2026-12-04"));
  expect(day.remindersStopAt).toBeNull();
  await json(
    await call(token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[legacy]",
      platform: "ios",
      language: "pt-BR",
      criticalAlertsEnabled: false,
    }),
  );
  clock.now = "2027-01-12T11:00:00.000Z";
  await server.runJob(clock.now);
  const alert = server.push.sent.find(
    (message) => message.kind === "alert" && message.data.kind === "doses_due",
  );
  expect(alert).toMatchObject({
    category: expect.any(String),
    body: expect.stringContaining("Losartana"),
  });
  if (alert?.kind !== "alert" || alert.data.kind !== "doses_due")
    throw new Error("Missing reminder");
  await json(await call(token, "POST", "/doses/take", { doses: alert.data.doses }));
  server.push.sent.length = 0;
  clock.now = "2027-01-12T11:30:00.000Z";
  await server.runJob(clock.now);
  expect(server.push.sent.filter((message) => message.kind === "alert")).toEqual([]);
});

test("SUB-1: above two non-archived medicines, reads and reminder grace continue until the person archives or subscribes", async () => {
  server.store.subscribeEveryone = false;
  const ana = await signUp();
  await json(await call(ana.token, "POST", "/imports/legacy", fiveSeed), 201);
  expect(server.store.checks).toBe(0);

  const medicines = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  expect(medicines).toHaveLength(4);
  const losartana = byName(medicines, "Losartana");
  const day = await json<History>(await call(ana.token, "GET", "/history?date=2026-12-02"));
  expect(day.doses).toHaveLength(2);
  expect(
    (await json<Report>(await call(ana.token, "GET", "/reports?period=month"))).outcomes,
  ).toMatchObject({ onTime: 1, late: 0 });
  expect(
    (await json<Achievements>(await call(ana.token, "GET", "/achievements"))).earned,
  ).toHaveLength(2);
  expect(server.store.checks).toBe(0);

  const widget = () =>
    call(ana.token, "GET", "/widgets/snapshot").then((response) => json(response));
  expect(await widget()).toMatchObject({ subscriptionRequired: true });
  const [taken] = day.doses;
  for (const [method, path, body] of [
    ["PATCH", `/medicines/${losartana.id}`, { version: losartana.version, name: "Losartan" }],
    [
      "POST",
      `/medicines/${losartana.id}/stock`,
      { id: crypto.randomUUID(), kind: "adjust", count: 5 },
    ],
    ["PATCH", `/doses/${taken!.id}`, { version: taken!.version, status: "skipped" }],
  ] as const) {
    expect(await json(await call(ana.token, method, path, body), 402)).toEqual({
      error: "subscription_required",
    });
  }
  await json(
    await call(ana.token, "POST", `/medicines/${byName(medicines, "Vitamina D").id}/archive`),
  );
  expect(await widget()).toMatchObject({ subscriptionRequired: false });
  expect(await json(await call(ana.token, "GET", "/history?date=2026-12-02"))).toMatchObject({
    doses: day.doses,
  });
});

test("PPL-2: an old user's two free medicines are counted across everyone in the account", async () => {
  server.store.subscribeEveryone = false;
  const ana = await signUp();
  await json(await call(ana.token, "POST", "/imports/legacy", fiveSeed), 201);
  const active = (await json<Medicine[]>(await call(ana.token, "GET", "/medicines"))).filter(
    ({ status }) => status !== "archived",
  );
  for (const { id } of active.slice(1)) {
    await json(await call(ana.token, "POST", `/medicines/${id}/archive`));
  }
  const mother = await json<Person>(
    await call(ana.token, "POST", "/people", { id: crypto.randomUUID(), name: "Mãe" }),
    201,
  );
  const added = (personId?: string) =>
    call(ana.token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      personId,
      name: "Dipirona",
      form: "pill",
      schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
    } satisfies CreateMedicine);
  await json(await added(mother.id), 201);
  for (const personId of [mother.id, undefined]) {
    expect(await json(await added(personId), 402)).toEqual({ error: "subscription_required" });
  }
});

test("PPL-2: another person's medicine counts toward the free ones that keep an old user's reminders", async () => {
  const ana = await signUp();
  await json(
    await call(ana.token, "POST", "/imports/legacy", {
      ...fiveSeed,
      medicines: fiveSeed.medicines.slice(0, 1),
    }),
    201,
  );
  const mother = await json<Person>(
    await call(ana.token, "POST", "/people", { id: crypto.randomUUID(), name: "Mãe" }),
    201,
  );
  for (const name of ["Dipirona", "Losartana"]) {
    await json(
      await call(ana.token, "POST", "/medicines", {
        id: crypto.randomUUID(),
        personId: mother.id,
        name,
        form: "pill",
        schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
      } satisfies CreateMedicine),
      201,
    );
  }
  server.store.subscribeEveryone = false;
  await server.forgetSubscription(ana.accountId);
  const stopsAt = async () =>
    (await json<Today>(await call(ana.token, "GET", "/today?date=2026-12-04"))).remindersStopAt;
  expect(await stopsAt()).not.toBeNull();

  const medicines = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  const hers = medicines.find(({ personId }) => personId === mother.id);
  await json(await call(ana.token, "POST", `/medicines/${hers?.id}/archive`));
  expect(await stopsAt()).toBeNull();
});

test("asks for a sign-in", async () => {
  for (const [method, body] of [
    ["GET", undefined],
    ["POST", fiveSeed],
  ] as const) {
    expect(await json(await call("", method, "/imports/legacy", body), 401)).toEqual({
      error: "not_signed_in",
    });
  }
});

test("needs the phone's time zone when the account has no medicines yet, and stays on offer", async () => {
  const ana = await signUp();
  const { timeZone: _timeZone, ...withoutTimeZone } = fourSeed;
  expect(
    await json(await call(ana.token, "POST", "/imports/legacy", withoutTimeZone), 400),
  ).toEqual({ error: "time_zone_required" });
  expect(await json<LegacyImportStatus>(await call(ana.token, "GET", "/imports/legacy"))).toEqual({
    receipt: null,
  });
});

test("refuses a dose that points at a schedule the medicine doesn't have", async () => {
  const ana = await signUp();
  const [atenolol] = fourSeed.medicines;
  const stray = {
    ...fourSeed,
    medicines: [
      {
        ...atenolol,
        doses: [dose(ids.dipirona, "2026-12-03T10:00:00.000Z", "skipped")],
      },
    ],
  };
  expect(await json(await call(ana.token, "POST", "/imports/legacy", stray), 400)).toEqual({
    error: "invalid_input",
  });
  expect(await rowCounts()).toMatchObject({ medicines: 0, legacy_imports: 0 });
});

test("ACC-6: deleting the account deletes its import, so a new account can import again", async () => {
  const ana = await signUp();
  await call(ana.token, "POST", "/imports/legacy", fiveSeed);
  const deleted = await server.fetch(`${testOrigin}/api/auth/delete-user`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${ana.token}`,
      "content-type": "application/json",
      origin: testOrigin,
    },
    body: "{}",
  });
  expect(deleted.status).toBe(200);
  expect(await rowCounts()).toEqual(Object.fromEntries(rowTables.map((table) => [table, 0])));

  const again = await signUp("ana.again@example.com");
  expect(
    await json<LegacyImportResult>(
      await call(again.token, "POST", "/imports/legacy", fiveSeed),
      201,
    ),
  ).toMatchObject({ alreadyImported: false, medicinesCount: 4 });
});

test("an imported pack whose old history counted 146 after the refill but showed 10 left is a pack of 10, and a correction by hand later that day keeps it", async () => {
  const ana = await signUp();
  await json<LegacyImportResult>(
    await call(ana.token, "POST", "/imports/legacy", {
      sourceVersion: "5.x",
      timeZone: saoPaulo,
      medicines: [
        {
          name: "Omeprazol",
          form: "capsule",
          status: "active",
          stock: 10,
          schedules: [{ id: ids.dipirona, kind: "as_needed", startsOn: "2026-11-01" }],
          doses: [],
          refills: [{ quantity: 146, occurredAt: "2026-12-03T15:00:00.000Z" }],
          createdAt: "2026-11-01T12:00:00.000Z",
        },
      ],
      badges: [],
    } satisfies LegacyImportPayload),
    201,
  );
  const [imported] = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  expect(imported).toMatchObject({ unit: "count", stock: 10, boxSize: 10 });

  clock.now = "2026-12-04T23:00:00.000Z";
  const taken = await call(ana.token, "POST", `/medicines/${imported!.id}/doses`, {
    id: crypto.randomUUID(),
    amount: 1,
  });
  expect(taken.status).toBe(201);
  const corrected = await call(ana.token, "POST", `/medicines/${imported!.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "adjust",
    count: 7,
  });
  expect(await corrected.json()).toMatchObject({ stock: 7, boxSize: 10 });
});

type LegacyMedicine = LegacyImportPayload["medicines"][number];

async function importOne(token: string, medicine: Partial<LegacyMedicine>) {
  await json<LegacyImportResult>(
    await call(token, "POST", "/imports/legacy", {
      sourceVersion: "5.x",
      timeZone: saoPaulo,
      medicines: [
        {
          name: "Losartana",
          form: "pill",
          status: "active",
          schedules: [{ id: ids.dipirona, kind: "as_needed", startsOn: "2026-11-01" }],
          doses: [],
          refills: [],
          createdAt: "2026-11-01T12:00:00.000Z",
          ...medicine,
        },
      ],
      badges: [],
    } satisfies LegacyImportPayload),
    201,
  );
  const [imported] = await json<Medicine[]>(await call(token, "GET", "/medicines"));
  return imported!;
}

const takenEverySixHours = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const at = new Date(Date.parse("2026-11-01T12:00:00.000Z") + index * 6 * 3_600_000);
    return dose(ids.dipirona, at.toISOString(), "taken", at.toISOString());
  });

test("IMP-2: chapters and badges the old app's doses already passed unlock at import, with no notification", async () => {
  const ana = await signUp();
  await json(
    await call(ana.token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[phone]",
      platform: "ios",
      language: "pt-BR",
      criticalAlertsEnabled: false,
    } satisfies RegisterDevice),
  );
  await importOne(ana.token, { stock: 30, doses: takenEverySixHours(120) });

  const profile = await json<RhythmProfile>(await call(ana.token, "GET", "/rhythm/profile"));
  expect(profile).toMatchObject({ takenTotal: 120, next: { milestone: 200, remaining: 80 } });
  expect(profile.chapters.map(({ milestone, unlockedAt }) => [milestone, unlockedAt])).toEqual([
    [50, evening],
  ]);
  const achievements = await json<Achievements>(await call(ana.token, "GET", "/achievements"));
  expect(achievements.earned.filter(({ badge }) => badge.startsWith("takenTotal"))).toEqual(
    [10, 25, 50, 100].map((count) => ({ badge: `takenTotal${count}`, earnedAt: evening })),
  );
  expect(server.push.sent.filter(({ kind }) => kind === "alert")).toEqual([]);
});

describe("IMP-2: numbers start on the day of the import", () => {
  const onTimeTwiceADay = (days: number) =>
    Array.from({ length: days }, (_, index) => {
      const day = new Date(Date.parse("2026-12-03T00:00:00.000Z") - index * 86_400_000)
        .toISOString()
        .slice(0, 10);
      return [`${day}T11:00:00.000Z`, `${day}T23:00:00.000Z`].map((at) =>
        dose(ids.losartana, at, "taken", at),
      );
    }).flat();
  const twiceADay: LegacyMedicine["schedules"] = [
    {
      id: ids.losartana,
      kind: "times",
      startsOn: "2026-11-01",
      times: [
        { time: "08:00", amount: 1 },
        { time: "20:00", amount: 1 },
      ],
      every: 1,
      unit: "day",
    },
  ];

  async function pdfText(token: string, language: string) {
    const response = await call(token, "GET", `/reports/pdf?period=month&language=${language}`);
    expect(response.status).toBe(200);
    const pdf = await getDocumentProxy(new Uint8Array(await response.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  }

  test("old days with only taken doses raise no percentage, streak or calendar day, in Reports, Your rhythm and the PDF alike", async () => {
    const { token } = await signUp();
    const medicine = await importOne(token, { schedules: twiceADay, doses: onTimeTwiceADay(30) });
    clock.now = "2026-12-06T01:00:00.000Z";

    const report = await json<Report>(await call(token, "GET", "/reports?period=month"));
    expect(report).toMatchObject({
      countsFrom: "2026-12-04",
      streakDays: 0,
      outcomes: { onTime: 0, missed: 3, total: 3, onTimePercent: 0 },
    });
    expect(
      await json<Report>(
        await call(token, "GET", `/reports?period=month&medicineId=${medicine.id}`),
      ),
    ).toMatchObject({ outcomes: { total: 3, onTimePercent: 0 } });

    const rhythm = await json<Rhythm>(await call(token, "GET", "/rhythm"));
    expect(rhythm).toMatchObject({
      countsFrom: "2026-12-04",
      onTimePercent: 0,
      streak: { current: 0, longest: 0 },
      takenTotal: 60,
    });
    expect(rhythm.calendar.filter(({ due }) => due > 0).map(({ date }) => date)).toEqual([
      "2026-12-04",
      "2026-12-05",
    ]);

    expect(await pdfText(token, "en")).toContain("0% (0 of 3 doses)");
    expect(await pdfText(token, "en")).toContain("Doses count from Dec 4, 2026");
    expect(await pdfText(token, "pt-BR")).toContain("As doses contam a partir de 04/12/2026");
  });

  test("old doses stay in History, and the badges and chapter they earned stay earned", async () => {
    const { token } = await signUp();
    await importOne(token, { schedules: twiceADay, doses: onTimeTwiceADay(30) });

    const day = await json<History>(await call(token, "GET", "/history?date=2026-12-02"));
    expect(day.doses.map(({ status }) => status)).toEqual(["taken", "taken"]);
    const { earned, progress } = await json<Achievements>(
      await call(token, "GET", "/achievements"),
    );
    expect(earned.map(({ badge }) => badge)).toEqual(
      expect.arrayContaining(["onTimeTotal50", "onTimeStreak14", "takenTotal50"]),
    );
    expect(progress.onTimeStreak.current).toBe(0);
    const profile = await json<RhythmProfile>(await call(token, "GET", "/rhythm/profile"));
    expect(profile.chapters.map(({ milestone }) => milestone)).toEqual([50]);
    expect(profile.chapters[0]!.facts.length).toBeGreaterThanOrEqual(3);
  });

  test("a period that begins after the import says nothing about it", async () => {
    const { token } = await signUp();
    await importOne(token, { schedules: twiceADay, doses: onTimeTwiceADay(30) });
    clock.now = "2026-12-10T22:00:00.000Z";
    expect(await json<Report>(await call(token, "GET", "/reports?period=week"))).toMatchObject({
      fromDate: "2026-12-04",
      countsFrom: null,
    });
  });

  test("an import that brought no doses changes no number", async () => {
    const { token } = await signUp();
    await importOne(token, { schedules: twiceADay, doses: [] });
    expect(await json<Report>(await call(token, "GET", "/reports?period=month"))).toMatchObject({
      countsFrom: null,
    });
  });
});

test("a returning user keeps written chapters but needs a plan to generate new ones", async () => {
  server.store.subscribeEveryone = false;
  const { token, accountId } = await signUp();
  await importOne(token, { stock: 30, doses: takenEverySixHours(120) });
  const write = () => call(token, "POST", "/rhythm/chapters/50/sentences");
  await json(await write(), 402);
  expect(server.ai.requests).toHaveLength(0);
  server.store.subscribe(accountId, "2027-01-01T00:00:00.000Z");
  await server.forgetSubscription(accountId);
  const profile = await json<RhythmProfile>(await call(token, "GET", "/rhythm/profile"));
  const sentences = profile.chapters[0]!.facts.map((_, index) =>
    index === 0 ? "First fact." : "Another fact.",
  );
  server.ai.answer({ sentences });
  expect(await json(await write())).toMatchObject({ sentences });
  server.store.subscribers.delete(accountId);
  await server.forgetSubscription(accountId);
  expect(await json(await write())).toMatchObject({ sentences });
  expect(server.ai.requests).toHaveLength(1);
});

test("an imported medicine with 30 left after 120 taken doses and no refill is a box of 30, not 150", async () => {
  const ana = await signUp();
  const imported = await importOne(ana.token, { stock: 30, doses: takenEverySixHours(120) });
  expect(imported).toMatchObject({ unit: "count", stock: 30, boxSize: 30 });

  clock.now = "2026-12-04T23:00:00.000Z";
  const taken = await call(ana.token, "POST", `/medicines/${imported.id}/doses`, {
    id: crypto.randomUUID(),
    amount: 1,
  });
  expect(taken.status).toBe(201);
  const [after] = await json<Medicine[]>(await call(ana.token, "GET", "/medicines"));
  expect(after).toMatchObject({ stock: 29, boxSize: 30 });
});

test("an imported medicine with nothing left has no box size until the first refill", async () => {
  const ana = await signUp();
  const imported = await importOne(ana.token, { stock: 0, doses: takenEverySixHours(40) });
  expect(imported).toMatchObject({ stock: 0, boxSize: null });
  const refilled = await call(ana.token, "POST", `/medicines/${imported.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "refill",
    quantity: 30,
  });
  expect(await refilled.json()).toMatchObject({ stock: 30, boxSize: 30 });
});

test("an imported medicine in ml keeps the amount it had as its box", async () => {
  const ana = await signUp();
  const imported = await importOne(ana.token, {
    form: "liquid",
    unit: "ml",
    stock: 80,
    doses: takenEverySixHours(60),
  });
  expect(imported).toMatchObject({ unit: "ml", stock: 80, boxSize: 80 });
});
