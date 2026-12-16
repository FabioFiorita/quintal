import {
  doseUnits,
  medicineForms,
  timeZoneHeader,
  unitsForForm,
  type CreateMedicine,
  type Medicine,
  type ScheduleInput,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";
import { medicineStore } from "./store.ts";

const clock = { now: "2026-12-04T10:00:00.000Z" };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.reset();
});

const saoPaulo = "America/Sao_Paulo";

async function signUp(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

function call(
  token: string,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function daily(times: string[], extra: Partial<ScheduleInput> = {}): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn: "2026-12-04",
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
    ...extra,
  } as ScheduleInput;
}

function medicine(overrides: Partial<CreateMedicine> = {}): CreateMedicine {
  return {
    id: crypto.randomUUID(),
    name: "Losartana",
    form: "pill",
    schedules: [daily(["08:00"])],
    ...overrides,
  };
}

async function create(token: string, input: CreateMedicine, timeZone = saoPaulo) {
  const response = await call(token, "POST", "/medicines", input, { [timeZoneHeader]: timeZone });
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

async function list(token: string) {
  const response = await call(token, "GET", "/medicines");
  expect(response.status).toBe(200);
  return (await response.json()) as Medicine[];
}

async function errorOf(response: Response) {
  return { status: response.status, ...((await response.json()) as { error: string }) };
}

test("a signed-out request gets 401 not_signed_in", async () => {
  expect(await errorOf(await server.fetch(`${testOrigin}/api/medicines`))).toEqual({
    status: 401,
    error: "not_signed_in",
  });
});

test("PPL-1: the first medicine sets up one self person in the phone's time zone", async () => {
  const token = await signUp();
  expect(await list(token)).toEqual([]);
  const withoutZone = await call(token, "POST", "/medicines", medicine());
  expect(await errorOf(withoutZone)).toEqual({ status: 400, error: "time_zone_required" });

  const made = await create(token, medicine());
  expect(await server.people()).toEqual([{ isSelf: true, timeZone: saoPaulo }]);
  await create(token, medicine(), "Europe/Lisbon");
  expect(await server.people()).toEqual([{ isSelf: true, timeZone: saoPaulo }]);
  expect(made.nextDoseAt).toBe("2026-12-04T11:00:00.000Z");
});

test("an unknown time zone is invalid input", async () => {
  const token = await signUp();
  const response = await call(token, "POST", "/medicines", medicine(), {
    [timeZoneHeader]: "Mars/Olympus_Mons",
  });
  expect(await errorOf(response)).toEqual({ status: 400, error: "invalid_input" });
});

test("ADD-7: one request saves the medicine, all of a day's times in one block, its stock and its end", async () => {
  const token = await signUp();
  const schedule = daily(["20:00", "08:00", "14:00"], { label: "with food" });
  const made = await create(
    token,
    medicine({
      name: "  Amoxicilina   500 ",
      strength: "500 mg",
      color: "teal",
      notes: "After meals",
      alert: "critical",
      stock: 21,
      courseEndsAt: "2026-12-10T23:59:00-03:00",
      schedules: [schedule],
    }),
  );
  expect(made).toMatchObject({
    name: "Amoxicilina 500",
    strength: "500 mg",
    form: "pill",
    unit: "count",
    color: "teal",
    notes: "After meals",
    status: "active",
    alert: "critical",
    lowStockDays: 7,
    stock: 21,
    courseEndsAt: "2026-12-11T02:59:00.000Z",
    finished: false,
    nextDoseAt: "2026-12-04T11:00:00.000Z",
    createdVia: "manual",
    version: 1,
    createdAt: clock.now,
  });
  expect(made.schedules).toEqual([
    {
      id: schedule.id,
      kind: "times",
      startsOn: "2026-12-04",
      label: "with food",
      times: [
        { time: "08:00", amount: 1 },
        { time: "14:00", amount: 1 },
        { time: "20:00", amount: 1 },
      ],
      every: 1,
      unit: "day",
      weekdays: null,
      cycle: null,
      effectiveFrom: clock.now,
    },
  ]);
  expect(await list(token)).toEqual([made]);
  expect(await server.stockRecord(made.id)).toEqual([
    { kind: "adjust", quantity: 21, priceCents: null, currency: null },
  ]);
});

async function storedUnits(token: string) {
  return (await list(token)).map(({ name, form, unit }) => ({ name, form, unit }));
}

test("ADD-8: a medicine is stored with each unit its form allows", async () => {
  const token = await signUp();
  const choices = medicineForms.flatMap((form) =>
    unitsForForm[form].map((unit) => ({ form, unit })),
  );
  for (const { form, unit } of choices) {
    await create(token, medicine({ name: `${form} ${unit}`, form, unit }));
  }
  const stored = await storedUnits(token);
  expect(stored).toEqual(
    expect.arrayContaining(
      choices.map(({ form, unit }) => ({ name: `${form} ${unit}`, form, unit })),
    ),
  );
  expect(new Set(stored.map(({ unit }) => unit))).toEqual(new Set(doseUnits));
  expect(stored).toEqual(
    expect.arrayContaining([{ name: "injection iu", form: "injection", unit: "iu" }]),
  );
});

test("ADD-8: a medicine sent without a unit gets its form's first unit", async () => {
  const token = await signUp();
  for (const form of medicineForms) await create(token, medicine({ name: form, form }));
  const stored = await storedUnits(token);
  expect(stored).toEqual(
    expect.arrayContaining(
      medicineForms.map((form) => ({ name: form, form, unit: unitsForForm[form][0] })),
    ),
  );
  expect(stored).toEqual(
    expect.arrayContaining([
      { name: "injection", form: "injection", unit: "count" },
      { name: "liquid", form: "liquid", unit: "ml" },
    ]),
  );
});

test("ADD-8: a unit the form doesn't allow is refused, on create and on an edit of the unit alone", async () => {
  const token = await signUp();
  for (const input of [
    medicine({ form: "pill", unit: "iu" }),
    medicine({ form: "liquid", unit: "count" }),
  ]) {
    const refused = await call(token, "POST", "/medicines", input, { [timeZoneHeader]: saoPaulo });
    expect(await errorOf(refused)).toEqual({ status: 400, error: "invalid_input" });
  }
  expect(await server.rowsIn("medicines")).toBe(0);

  const pill = await create(token, medicine());
  const unitOnly = await call(token, "PATCH", `/medicines/${pill.id}`, { version: 1, unit: "iu" });
  expect(await errorOf(unitOnly)).toEqual({ status: 400, error: "invalid_input" });
  const both = await call(token, "PATCH", `/medicines/${pill.id}`, {
    version: 1,
    form: "cream",
    unit: "iu",
  });
  expect(await errorOf(both)).toEqual({ status: 400, error: "invalid_input" });
  expect(await list(token)).toEqual([pill]);
});

test("sending the same create twice returns the medicine made first", async () => {
  const token = await signUp();
  const input = medicine();
  const first = await create(token, input);
  const replay = await create(token, { ...input, name: "Changed on the way" });
  expect(replay).toEqual(first);
  expect(await server.rowsIn("medicines")).toBe(1);
  expect(await server.rowsIn("schedules")).toBe(1);

  const other = await signUp("bia@example.com");
  const taken = await call(other, "POST", "/medicines", input, { [timeZoneHeader]: saoPaulo });
  expect(await errorOf(taken)).toEqual({ status: 409, error: "id_taken" });
  const schedule = input.schedules[0];
  const reused = await call(
    other,
    "POST",
    "/medicines",
    medicine({ schedules: [schedule as ScheduleInput] }),
    { [timeZoneHeader]: saoPaulo },
  );
  expect(await errorOf(reused)).toEqual({ status: 409, error: "id_taken" });
});

test("SCH-1 to SCH-13: every kind of schedule is accepted and comes back as sent", async () => {
  const token = await signUp();
  const schedules: ScheduleInput[] = [
    daily(["08:00", "20:00"]),
    {
      ...daily([]),
      times: [
        { time: "08:00", amount: 1 },
        { time: "20:00", amount: 2 },
      ],
    } as ScheduleInput,
    {
      id: crypto.randomUUID(),
      kind: "interval",
      startsOn: "2026-12-04",
      everyHours: 8,
      first: { time: "06:00", amount: 1 },
    },
    daily(["09:00"], { every: 10 }),
    daily(["09:00"], { every: 2, unit: "week" }),
    daily(["09:00"], { unit: "month", startsOn: "2027-01-31" }),
    daily(["09:00"], { unit: "year" }),
    daily(["09:00"], { unit: "week", weekdays: [5, 1, 3] }),
    daily(["09:00"], { cycle: { onDays: 21, offDays: 7 } }),
    {
      id: crypto.randomUUID(),
      kind: "after_last",
      startsOn: "2026-12-05",
      label: "with breakfast",
      everyHours: 6,
      first: { time: "09:00", amount: 1 },
    },
  ];
  const made = await create(token, medicine({ schedules }));
  expect(made.schedules.map(({ id }) => id)).toEqual(schedules.map(({ id }) => id));
  expect(made.schedules[7]).toMatchObject({ unit: "week", weekdays: [1, 3, 5] });
  expect(made.schedules[8]).toMatchObject({ cycle: { onDays: 21, offDays: 7 } });
  expect(made.schedules[9]).toMatchObject({ kind: "after_last", label: "with breakfast" });

  const asNeeded = await create(
    token,
    medicine({
      schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
    }),
  );
  expect(asNeeded).toMatchObject({ nextDoseAt: null, schedules: [{ kind: "as_needed" }] });
});

test.each([
  {
    rule: "the same time twice",
    schedule: daily(["08:00", "08:00"]),
    error: "schedule_times_repeat",
  },
  {
    rule: "weekdays on a daily repeat",
    schedule: daily(["08:00"], { weekdays: [1] }),
    error: "schedule_weekdays_need_weeks",
  },
  {
    rule: "a cycle on every other day",
    schedule: daily(["08:00"], { every: 2, cycle: { onDays: 21, offDays: 7 } }),
    error: "schedule_cycle_needs_every_day",
  },
  {
    rule: "every 400 days",
    schedule: daily(["08:00"], { every: 400 }),
    error: "schedule_every_too_large",
  },
  { rule: "a time past midnight", schedule: daily(["24:00"]), error: "invalid_input" },
  {
    rule: "times without a repeat",
    schedule: { ...daily(["08:00"]), every: undefined } as unknown as ScheduleInput,
    error: "invalid_input",
  },
])("a schedule with $rule answers 400 $error", async ({ schedule, error }) => {
  const token = await signUp();
  const response = await call(token, "POST", "/medicines", medicine({ schedules: [schedule] }), {
    [timeZoneHeader]: saoPaulo,
  });
  expect(await errorOf(response)).toEqual({ status: 400, error });
  expect(await server.rowsIn("medicines")).toBe(0);
});

test("two schedules with one id, a stock end without counted stock, or a start after the end are refused", async () => {
  const token = await signUp();
  const schedule = daily(["08:00"]);
  const post = (input: CreateMedicine) =>
    call(token, "POST", "/medicines", input, { [timeZoneHeader]: saoPaulo }).then(errorOf);
  expect(await post(medicine({ schedules: [schedule, { ...schedule }] }))).toEqual({
    status: 400,
    error: "schedule_ids_repeat",
  });
  expect(await post(medicine({ courseEndsAtStock: 0 }))).toEqual({
    status: 400,
    error: "course_end_needs_stock",
  });
  expect(
    await post(
      medicine({
        courseEndsAt: "2026-12-06T12:00:00-03:00",
        schedules: [daily(["08:00"], { startsOn: "2026-12-07" })],
      }),
    ),
  ).toEqual({ status: 400, error: "schedule_starts_after_course_end" });
});

test("MED-5: by next dose, then as-needed, paused and finished by name, archived last", async () => {
  const token = await signUp();
  const eight = await create(token, medicine({ name: "Eight", schedules: [daily(["08:00"])] }));
  const seven = await create(token, medicine({ name: "Seven", schedules: [daily(["07:00"])] }));
  const asNeeded = await create(
    token,
    medicine({
      name: "Zinc as needed",
      schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
    }),
  );
  const paused = await create(token, medicine({ name: "Aspirin paused" }));
  await call(token, "POST", `/medicines/${paused.id}/pause`, { until: null });
  const finished = await create(
    token,
    medicine({ name: "Antibiotic done", courseEndsAt: "2026-12-04T09:00:00Z" }),
  );
  const archived = await create(token, medicine({ name: "Archived" }));
  await call(token, "POST", `/medicines/${archived.id}/archive`);

  expect((await list(token)).map(({ id }) => id)).toEqual([
    seven.id,
    eight.id,
    asNeeded.id,
    paused.id,
    finished.id,
    archived.id,
  ]);
});

test("ADD-10: moving 08:00 to 09:00 closes the old revision and starts a new one", async () => {
  const token = await signUp();
  const schedule = daily(["08:00"]);
  const made = await create(token, medicine({ schedules: [schedule] }));

  clock.now = "2026-12-04T13:00:00.000Z";
  const moved = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: 1,
    name: "Losartana Potássica",
    schedules: [{ ...schedule, times: [{ time: "09:00", amount: 1 }] }],
  });
  expect(moved.status).toBe(200);
  expect(await moved.json()).toMatchObject({
    name: "Losartana Potássica",
    version: 2,
    updatedAt: clock.now,
    nextDoseAt: "2026-12-05T12:00:00.000Z",
    schedules: [
      { id: schedule.id, times: [{ time: "09:00", amount: 1 }], effectiveFrom: clock.now },
    ],
  });
  expect(await server.scheduleRevisions(made.id)).toEqual([
    {
      seriesId: schedule.id,
      times: [{ time: "08:00", amount: 1 }],
      label: null,
      effectiveUntil: clock.now,
    },
    {
      seriesId: schedule.id,
      times: [{ time: "09:00", amount: 1 }],
      label: null,
      effectiveUntil: null,
    },
  ]);
});

test("a label-only edit opens no revision, and a dropped schedule ends", async () => {
  const token = await signUp();
  const kept = daily(["08:00"]);
  const dropped = daily(["20:00"]);
  const made = await create(token, medicine({ schedules: [kept, dropped] }));

  const relabeled = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: 1,
    schedules: [{ ...kept, label: "with breakfast" }],
  });
  expect(relabeled.status).toBe(200);
  expect((await relabeled.json()) as Medicine).toMatchObject({
    version: 2,
    schedules: [{ id: kept.id, label: "with breakfast" }],
  });
  expect(await server.scheduleRevisions(made.id)).toEqual([
    {
      seriesId: kept.id,
      times: [{ time: "08:00", amount: 1 }],
      label: "with breakfast",
      effectiveUntil: null,
    },
    {
      seriesId: dropped.id,
      times: [{ time: "20:00", amount: 1 }],
      label: null,
      effectiveUntil: clock.now,
    },
  ]);
});

test("concurrent edits keep only the winning medicine and its schedule revisions", async () => {
  const token = await signUp();
  const kept = daily(["08:00"]);
  const dropped = daily(["12:00"]);
  const made = await create(token, medicine({ schedules: [kept, dropped] }));
  const store = medicineStore(server.db);
  const path = `/medicines/${made.id}`;
  const winner = daily(["18:00"]);
  const response = await server.fetchWith(
    {
      medicines: {
        ...store,
        async updateMedicine(...args) {
          const other = await call(token, "PATCH", path, {
            version: 1,
            name: "Winner",
            schedules: [kept, dropped, winner],
          });
          expect(other.status).toBe(200);
          return store.updateMedicine(...args);
        },
      },
    },
    `${testOrigin}/api${path}`,
    {
      method: "PATCH",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        version: 1,
        name: "Loser",
        schedules: [{ ...kept, label: "Breakfast" }, daily(["21:00"])],
      }),
    },
  );
  expect(await errorOf(response)).toEqual({ status: 409, error: "medicine_changed" });
  expect(await list(token)).toMatchObject([{ name: "Winner", version: 2 }]);
  expect(await server.scheduleRevisions(made.id)).toMatchObject(
    [kept, dropped, winner].map(({ id }) => ({ seriesId: id, label: null, effectiveUntil: null })),
  );
});

test("an edit made on an old version answers 409 medicine_changed", async () => {
  const token = await signUp();
  const made = await create(token, medicine());
  expect(
    (await call(token, "PATCH", `/medicines/${made.id}`, { version: 1, name: "A" })).status,
  ).toBe(200);
  const stale = await call(token, "PATCH", `/medicines/${made.id}`, { version: 1, name: "B" });
  expect(await errorOf(stale)).toEqual({ status: 409, error: "medicine_changed" });
  const missing = await call(token, "PATCH", `/medicines/${made.id}`, { name: "B" });
  expect(await errorOf(missing)).toEqual({ status: 400, error: "invalid_input" });
});

test("LIF-1 and LIF-2: a timed pause holds doses until it ends, and Resume ends any pause", async () => {
  const token = await signUp();
  const made = await create(token, medicine());
  const garbled = await call(token, "POST", `/medicines/${made.id}/pause`, { until: "tomorrow" });
  expect(await errorOf(garbled)).toEqual({ status: 400, error: "invalid_input" });
  const passed = await call(token, "POST", `/medicines/${made.id}/pause`, {
    until: "2026-12-04T09:00:00Z",
  });
  expect(await errorOf(passed)).toEqual({ status: 400, error: "pause_end_passed" });

  const paused = await call(token, "POST", `/medicines/${made.id}/pause`, {
    until: "2026-12-06T08:00:00-03:00",
  });
  expect(await paused.json()).toMatchObject({
    status: "paused",
    pause: { startsAt: clock.now, endsAt: "2026-12-06T11:00:00.000Z" },
    nextDoseAt: "2026-12-06T11:00:00.000Z",
  });

  clock.now = "2026-12-06T12:00:00.000Z";
  expect((await list(token))[0]).toMatchObject({
    status: "active",
    pause: null,
    nextDoseAt: "2026-12-07T11:00:00.000Z",
  });

  await call(token, "POST", `/medicines/${made.id}/pause`, { until: null });
  expect((await list(token))[0]).toMatchObject({ status: "paused", nextDoseAt: null });
  const resumed = await call(token, "POST", `/medicines/${made.id}/resume`);
  expect(await resumed.json()).toMatchObject({
    status: "active",
    pause: null,
    nextDoseAt: "2026-12-07T11:00:00.000Z",
  });
  expect(await server.rowsIn("pauses")).toBe(2);
});

test("LIF-3 and LIF-4: archive stops doses and keeps the schedules; restore brings it back", async () => {
  const token = await signUp();
  const made = await create(token, medicine());
  const archived = await call(token, "POST", `/medicines/${made.id}/archive`);
  expect(await archived.json()).toMatchObject({ status: "archived", nextDoseAt: null });
  const pause = await call(token, "POST", `/medicines/${made.id}/pause`, { until: null });
  expect(await errorOf(pause)).toEqual({ status: 409, error: "medicine_archived" });

  const restored = await call(token, "POST", `/medicines/${made.id}/restore`);
  expect(await restored.json()).toMatchObject({
    status: "active",
    nextDoseAt: made.nextDoseAt,
    schedules: made.schedules,
  });
});

test("a restore that wins the last free slot leaves no part of a concurrent addition", async () => {
  server.store.subscribeEveryone = false;
  const token = await signUp();
  const imported = await call(token, "POST", "/imports/legacy", {
    sourceVersion: "5.x",
    timeZone: saoPaulo,
    medicines: ["active", "archived"].map((status) => ({
      name: status,
      form: "pill",
      status,
      schedules: [daily(["08:00"])],
      doses: [],
      refills: [],
      createdAt: clock.now,
    })),
    badges: [],
  });
  expect(imported.status).toBe(201);
  const archived = (await list(token)).find(({ status }) => status === "archived")!;
  const store = medicineStore(server.db);
  const added = medicine({ stock: null });
  const response = await server.fetchWith(
    {
      medicines: {
        ...store,
        async insertMedicine(...args) {
          const restored = await call(token, "POST", `/medicines/${archived.id}/restore`);
          expect(restored.status).toBe(200);
          return store.insertMedicine(...args);
        },
      },
    },
    `${testOrigin}/api/medicines`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(added),
    },
  );
  expect(await errorOf(response)).toEqual({ status: 402, error: "subscription_required" });
  expect((await list(token)).map(({ status }) => status)).toEqual(["active", "active"]);
  expect(await server.scheduleRevisions(added.id)).toEqual([]);
});

test("LIF-5 and LIF-6: a treatment end on a date or at a stock amount finishes the medicine", async () => {
  const token = await signUp();
  const made = await create(token, medicine({ schedules: [daily(["08:00", "14:00"])] }));
  const today = await call(token, "PUT", `/medicines/${made.id}/course-end`, {
    courseEndsAt: "2026-12-04T12:00:00-03:00",
    courseEndsAtStock: null,
  });
  expect(await today.json()).toMatchObject({
    courseEndsAt: "2026-12-04T15:00:00.000Z",
    nextDoseAt: "2026-12-04T11:00:00.000Z",
    finished: false,
  });
  clock.now = "2026-12-04T15:30:00.000Z";
  expect((await list(token))[0]).toMatchObject({ nextDoseAt: null, finished: true });

  const notCounted = await call(token, "PUT", `/medicines/${made.id}/course-end`, {
    courseEndsAt: null,
    courseEndsAtStock: 0,
  });
  expect(await errorOf(notCounted)).toEqual({ status: 400, error: "course_end_needs_stock" });

  const counted = await create(token, medicine({ stock: 2, courseEndsAtStock: 0 }));
  expect(counted).toMatchObject({ stock: 2, courseEndsAtStock: 0, finished: false });
  const used = await call(token, "POST", `/medicines/${counted.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "adjust",
    count: 0,
  });
  expect(await used.json()).toMatchObject({ stock: 0, finished: true, nextDoseAt: null });
});

test("STK-4 and STK-5: a refill adds to the stock with its price and currency, once per id", async () => {
  const token = await signUp();
  const made = await create(token, medicine({ stock: 5 }));
  const refill = {
    id: crypto.randomUUID(),
    kind: "refill",
    quantity: 30,
    priceCents: 2490,
    currency: "BRL",
  };
  const first = await call(token, "POST", `/medicines/${made.id}/stock`, refill);
  expect(await first.json()).toMatchObject({ stock: 35 });
  const replay = await call(token, "POST", `/medicines/${made.id}/stock`, refill);
  expect(await replay.json()).toMatchObject({ stock: 35 });
  expect(await server.stockRecord(made.id)).toEqual([
    { kind: "adjust", quantity: 5, priceCents: null, currency: null },
    { kind: "refill", quantity: 30, priceCents: 2490, currency: "BRL" },
  ]);
  const noCurrency = await call(token, "POST", `/medicines/${made.id}/stock`, {
    ...refill,
    id: crypto.randomUUID(),
    currency: undefined,
  });
  expect(await errorOf(noCurrency)).toEqual({ status: 400, error: "invalid_input" });
});

test("MED-1 and STK-7: a medicine added with 14 left from a box of 30 keeps a box of 30", async () => {
  const token = await signUp();
  expect(await create(token, medicine({ stock: 14, boxSize: 30 }))).toMatchObject({
    stock: 14,
    boxSize: 30,
  });
  expect(await create(token, medicine({ stock: 10 }))).toMatchObject({ stock: 10, boxSize: 10 });
  expect(await create(token, medicine({ stock: 0 }))).toMatchObject({ stock: 0, boxSize: null });
  expect(await create(token, medicine())).toMatchObject({ stock: null, boxSize: null });
  expect(await create(token, medicine({ boxSize: 20 }))).toMatchObject({
    stock: null,
    boxSize: 20,
  });
});

test("STK-4 and STK-6: refills and corrections change the stock and keep the box size", async () => {
  const token = await signUp();
  const made = await create(token, medicine({ stock: 14, boxSize: 30 }));
  const stock = (body: Record<string, unknown>) =>
    call(token, "POST", `/medicines/${made.id}/stock`, { id: crypto.randomUUID(), ...body });
  const refilled = await stock({ kind: "refill", quantity: 30 });
  expect(await refilled.json()).toMatchObject({ stock: 44, boxSize: 30 });
  const corrected = await stock({ kind: "adjust", count: 25 });
  expect(await corrected.json()).toMatchObject({ stock: 25, boxSize: 30 });
});

test("an edit changes or clears the box size and leaves the stock", async () => {
  const token = await signUp();
  const made = await create(token, medicine({ stock: 14, boxSize: 30 }));
  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    boxSize: 20,
  });
  expect(await edited.json()).toMatchObject({ stock: 14, boxSize: 20, version: 2 });
  const cleared = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: 2,
    boxSize: null,
  });
  expect(await cleared.json()).toMatchObject({ stock: 14, boxSize: null });
  const zero = await call(token, "PATCH", `/medicines/${made.id}`, { version: 3, boxSize: 0 });
  expect(await errorOf(zero)).toEqual({ status: 400, error: "invalid_input" });
});

test("STK-6: correcting 15 to 12 records a −3 adjustment", async () => {
  const token = await signUp();
  const made = await create(token, medicine({ stock: 15 }));
  const adjusted = await call(token, "POST", `/medicines/${made.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "adjust",
    count: 12,
  });
  expect(await adjusted.json()).toMatchObject({ stock: 12 });
  expect((await server.stockRecord(made.id)).at(-1)).toMatchObject({
    kind: "adjust",
    quantity: -3,
  });
});

test("STK-7: no stock means not counting, rather than 0, until a refill or a correction starts the count and its box", async () => {
  const token = await signUp();
  const notCounting = await create(token, medicine());
  const zero = await create(token, medicine({ stock: 0 }));
  expect(notCounting.stock).toBeNull();
  expect(zero.stock).toBe(0);
  const refilled = await call(token, "POST", `/medicines/${notCounting.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "refill",
    quantity: 30,
  });
  expect(await refilled.json()).toMatchObject({ stock: 30, boxSize: 30 });
  const corrected = await call(token, "POST", `/medicines/${zero.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "adjust",
    count: 12,
  });
  expect(await corrected.json()).toMatchObject({ stock: 12, boxSize: 12 });
});

test("ADD-11: deleting removes the medicine and its records for good, for its owner only", async () => {
  const token = await signUp();
  const made = await create(token, medicine({ stock: 10 }));
  expect(await server.rowsIn("doses")).toBeGreaterThan(0);
  await call(token, "POST", `/medicines/${made.id}/pause`, { until: null });
  const other = await signUp("bia@example.com");
  expect(await errorOf(await call(other, "DELETE", `/medicines/${made.id}`))).toEqual({
    status: 404,
    error: "medicine_not_found",
  });
  expect(
    await errorOf(await call(other, "PATCH", `/medicines/${made.id}`, { version: 1 })),
  ).toEqual({
    status: 404,
    error: "medicine_not_found",
  });
  expect(await list(other)).toEqual([]);

  expect((await call(token, "DELETE", `/medicines/${made.id}`)).status).toBe(204);
  expect(await list(token)).toEqual([]);
  for (const table of ["medicines", "schedules", "pauses", "stock_movements", "doses"] as const) {
    expect(await server.rowsIn(table)).toBe(0);
  }
  expect((await call(token, "DELETE", `/medicines/${made.id}`)).status).toBe(404);
});

test("ACC-6: deleting the account deletes its person, medicines and everything under them", async () => {
  const token = await signUp();
  const kept = await signUp("bia@example.com");
  const made = await create(token, medicine({ stock: 10 }));
  await call(token, "PATCH", `/medicines/${made.id}`, {
    version: 1,
    schedules: [daily(["09:00"])],
  });
  await call(token, "POST", `/medicines/${made.id}/pause`, { until: null });
  const keptMedicine = await create(kept, medicine());

  const deleted = await server.fetch(`${testOrigin}/api/auth/delete-user`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      origin: testOrigin,
    },
    body: "{}",
  });
  expect(deleted.status).toBe(200);
  expect(await server.rowsIn("people")).toBe(1);
  expect(await server.rowsIn("medicines")).toBe(1);
  expect(await server.rowsIn("schedules")).toBe(1);
  expect(await server.rowsIn("pauses")).toBe(0);
  expect(await server.rowsIn("stock_movements")).toBe(0);
  expect(await server.rowsIn("doses")).toBe((await server.doseRows(keptMedicine.id)).length);
  expect(await list(kept)).toHaveLength(1);
});

test("too many changes in a minute answer 429, and reading still works", async () => {
  const token = await signUp();
  server.blocked.changes = true;
  const response = await call(token, "POST", "/medicines", medicine(), {
    [timeZoneHeader]: saoPaulo,
  });
  expect(await errorOf(response)).toEqual({ status: 429, error: "too_many_changes" });
  expect(await list(token)).toEqual([]);
});
