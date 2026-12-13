import {
  timeZoneHeader,
  type CreateMedicine,
  type Dose,
  type DoseChanges,
  type History,
  type Medicine,
  type ScheduleInput,
  type Today,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const clock = { now: "2026-12-04T10:00:00.000Z" };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.reset();
});

const today = "2026-12-04";

async function signUp(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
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

async function errorOf(response: Response) {
  return { status: response.status, ...((await response.json()) as { error: string }) };
}

function daily(times: string[]): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn: "2026-12-01",
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

async function create(token: string, overrides: Partial<CreateMedicine> = {}) {
  const response = await server.fetch(`${testOrigin}/api/medicines`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      [timeZoneHeader]: "America/Sao_Paulo",
    },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      name: "Losartana",
      form: "pill",
      stock: 30,
      schedules: [daily(["08:00"])],
      ...overrides,
    } satisfies CreateMedicine),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

async function history(token: string, date = today) {
  const response = await call(token, "GET", `/history?date=${date}`);
  expect(response.status).toBe(200);
  return (await response.json()) as History;
}

async function openDoses(token: string) {
  const response = await call(token, "GET", `/today?date=${today}`);
  const day = (await response.json()) as Today;
  return [...day.groups.flatMap(({ doses }) => doses), ...day.missed];
}

async function take(token: string, doses: Dose[], takenAt = "2026-12-04T11:00:00.000Z") {
  const response = await call(token, "POST", "/doses/take", {
    doses: doses.map(({ id, version }) => ({ id, version })),
    takenAt,
  });
  expect(response.status).toBe(200);
  return ((await response.json()) as DoseChanges).doses;
}

async function edit(token: string, dose: Dose, changes: Record<string, unknown>) {
  const response = await call(token, "PATCH", `/doses/${dose.id}`, {
    version: dose.version,
    ...changes,
  });
  expect(response.status).toBe(200);
  return (await response.json()) as DoseChanges;
}

async function skip(token: string, doses: Dose[]) {
  const response = await call(token, "POST", "/doses/skip", {
    doses: doses.map(({ id, version }) => ({ id, version })),
  });
  expect(response.status).toBe(200);
  return ((await response.json()) as DoseChanges).doses;
}

async function remove(token: string, dose: Dose) {
  const response = await call(token, "POST", "/doses/delete", {
    doses: [{ id: dose.id, version: dose.version }],
  });
  expect(response.status).toBe(200);
  return (await response.json()) as DoseChanges;
}

async function moveTime(token: string, made: Medicine, schedule: ScheduleInput, time: string) {
  const response = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    schedules: [{ ...schedule, times: [{ time, amount: 1 }] }],
  });
  expect(response.status).toBe(200);
}

async function eveningMovedToNoon(token: string) {
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T23:55:00.000Z";
  await moveTime(token, made, schedule, "12:30");
  const [dose] = await openDoses(token);
  expect(dose).toMatchObject({ localDue: "2026-12-04T12:30", status: "late" });
  return { made, dose: dose! };
}

async function refill(token: string, medicineId: string, quantity = 30) {
  const id = crypto.randomUUID();
  const response = await call(token, "POST", `/medicines/${medicineId}/stock`, {
    id,
    kind: "refill",
    quantity,
    priceCents: 2490,
    currency: "BRL",
  });
  expect(response.status).toBe(200);
  return id;
}

test("HIS-1: a past day shows its doses and refills, archived medicines included", async () => {
  const token = await signUp();
  const made = await create(token);
  const [dose] = await take(token, await openDoses(token));
  const refillId = await refill(token, made.id);
  clock.now = "2026-12-05T13:00:00.000Z";
  await call(token, "POST", `/medicines/${made.id}/archive`);
  const day = await history(token);
  expect(day).toMatchObject({ date: today, timeZone: "America/Sao_Paulo" });
  expect(day.doses).toEqual([dose]);
  expect(day.refills).toEqual([
    {
      id: refillId,
      medicineId: made.id,
      quantity: 30,
      priceCents: 2490,
      currency: "BRL",
      occurredAt: "2026-12-04T10:00:00.000Z",
    },
  ]);
  expect(await history(token, "2026-12-03")).toMatchObject({ doses: [], refills: [] });
  expect(await history(await signUp("bia@example.com"))).toEqual({
    date: today,
    timeZone: null,
    doses: [],
    refills: [],
  });
});

test("HIS-1: a missed dose shows as missed, and an as-needed dose sits on the day it was taken", async () => {
  const token = await signUp();
  await create(token);
  const asNeeded = await create(token, {
    name: "Dipirona",
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-01" }],
  });
  clock.now = "2026-12-05T12:00:00.000Z";
  const taken = await call(token, "POST", `/medicines/${asNeeded.id}/doses`, {
    id: crypto.randomUUID(),
    amount: 2,
    takenAt: "2026-12-05T01:30:00.000Z",
  });
  expect(taken.status).toBe(201);
  const day = await history(token);
  expect(day.doses.map(({ status, localDue, source }) => [status, localDue, source])).toEqual([
    ["missed", "2026-12-04T08:00", "schedule"],
    ["taken", "2026-12-04T22:30", "as_needed"],
  ]);
});

test("HIS-2: taken at 08:45 instead of 08:00 counts as late, and the stock stays", async () => {
  const token = await signUp();
  const made = await create(token);
  const [dose] = await take(token, await openDoses(token));
  clock.now = "2026-12-05T13:00:00.000Z";
  const changes = await edit(token, dose!, { takenAt: "2026-12-04T08:45:00-03:00" });
  expect(changes.doses).toMatchObject([
    { id: dose!.id, status: "taken", takenAt: "2026-12-04T11:45:00.000Z", timing: "late" },
  ]);
  expect(changes.medicines).toMatchObject([{ id: made.id, stock: 29 }]);
  expect(await server.doseMovements(made.id)).toEqual([{ doseId: dose!.id, quantity: -1 }]);
  expect((await history(token)).doses).toMatchObject([{ timing: "late", version: 3 }]);
});

test("HIS-2: a new amount recounts the dose's movement in place", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 10 });
  const [dose] = await take(token, await openDoses(token));
  await refill(token, made.id);
  const changes = await edit(token, dose!, { amount: 2 });
  expect(changes.doses).toMatchObject([{ amount: 2, status: "taken" }]);
  expect(changes.medicines).toMatchObject([{ stock: 38, boxSize: 10 }]);
  expect(await server.stockRecord(made.id)).toMatchObject([
    { kind: "adjust", quantity: 10 },
    { kind: "dose", quantity: -2 },
    { kind: "refill", quantity: 30 },
  ]);
});

test("HIS-2: an amount past what's left stops the stock at 0; an uncounted one records 0", async () => {
  const token = await signUp();
  const short = await create(token, { stock: 1 });
  const uncounted = await create(token, { name: "Uncounted", stock: null });
  const taken = await take(token, await openDoses(token));
  const [shortDose, uncountedDose] = [short, uncounted].map(({ id }) =>
    taken.find(({ medicineId }) => medicineId === id)!,
  );
  expect((await edit(token, shortDose!, { amount: 3 })).medicines).toMatchObject([{ stock: 0 }]);
  expect(await server.doseMovements(short.id)).toEqual([{ doseId: shortDose!.id, quantity: -1 }]);
  expect((await edit(token, uncountedDose!, { amount: 3 })).medicines).toMatchObject([
    { stock: null },
  ]);
  expect(await server.doseMovements(uncounted.id)).toEqual([
    { doseId: uncountedDose!.id, quantity: 0 },
  ]);
});

test("HIS-2: taken to skipped gives the stock back, and skipped to taken takes it again", async () => {
  const token = await signUp();
  const made = await create(token);
  const [dose] = await take(token, await openDoses(token));
  const skipped = await edit(token, dose!, { status: "skipped" });
  expect(skipped.doses).toMatchObject([{ status: "skipped", takenAt: null, timing: null }]);
  expect(skipped.medicines).toMatchObject([{ stock: 30 }]);
  expect(await server.doseMovements(made.id)).toEqual([]);
  const retaken = await edit(token, skipped.doses[0]!, { status: "taken" });
  expect(retaken.doses).toMatchObject([
    { status: "taken", takenAt: "2026-12-04T10:00:00.000Z", timing: "early" },
  ]);
  expect(retaken.medicines).toMatchObject([{ stock: 29 }]);
});

test("HIS-2: deleting a taken dose gives its stock back and takes it out of the day", async () => {
  const token = await signUp();
  const made = await create(token);
  const [dose] = await take(token, await openDoses(token));
  clock.now = "2026-12-05T13:00:00.000Z";
  const response = await call(token, "POST", "/doses/delete", {
    doses: [{ id: dose!.id, version: dose!.version }],
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ doses: [], medicines: [{ stock: 30 }] });
  expect(await server.doseMovements(made.id)).toEqual([]);
  expect((await history(token)).doses).toEqual([]);
});

test("HIS-2: a deleted dose due today comes back as the same dose, not taken", async () => {
  const token = await signUp();
  await create(token);
  const [dose] = await take(token, await openDoses(token));
  const deleted = await remove(token, dose!);
  expect(deleted.doses).toMatchObject([{ id: dose!.id, status: "pending", takenAt: null }]);
  expect((await history(token)).doses).toMatchObject([
    { id: dose!.id, localDue: "2026-12-04T08:00", status: "pending", version: 3 },
  ]);
});

test("HIS-2: a skipped dose due today comes back as not taken when deleted, after its time changed", async () => {
  const token = await signUp();
  const { dose } = await eveningMovedToNoon(token);
  const [skipped] = await skip(token, [dose]);
  await remove(token, skipped!);
  expect(
    (await openDoses(token)).map(({ id, localDue, status }) => [id, localDue, status]),
  ).toEqual([[dose.id, "2026-12-04T12:30", "late"]]);
});

test("HIS-2: a dose skipped before its time changed comes back at its own time when deleted", async () => {
  const token = await signUp();
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T21:40:00.000Z";
  const [skipped] = await skip(token, await openDoses(token));
  clock.now = "2026-12-04T23:54:00.000Z";
  await moveTime(token, made, schedule, "12:30");
  await remove(token, skipped!);
  expect(
    (await openDoses(token)).map(({ id, localDue, status }) => [id, localDue, status]),
  ).toEqual([[skipped!.id, "2026-12-04T18:30", "late"]]);
});

test("HIS-2: a dose taken before its time changed comes back at its own time with its stock when deleted", async () => {
  const token = await signUp();
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T21:40:00.000Z";
  const [taken] = await take(token, await openDoses(token));
  clock.now = "2026-12-04T23:54:00.000Z";
  await moveTime(token, made, schedule, "12:30");
  const deleted = await remove(token, taken!);
  expect(deleted.medicines).toMatchObject([{ id: made.id, stock: 30 }]);
  expect(await server.doseMovements(made.id)).toEqual([]);
  expect(
    (await openDoses(token)).map(({ id, localDue, status }) => [id, localDue, status]),
  ).toEqual([[taken!.id, "2026-12-04T18:30", "late"]]);
});

test("HIS-2: a taken dose due today comes back with its stock when deleted, after its time changed", async () => {
  const token = await signUp();
  const { made, dose } = await eveningMovedToNoon(token);
  await take(token, [dose], "2026-12-04T23:50:00.000Z");
  const [taken] = (await history(token)).doses;
  const deleted = await remove(token, taken!);
  expect(deleted.medicines).toMatchObject([{ id: made.id, stock: 30 }]);
  expect(await server.doseMovements(made.id)).toEqual([]);
  expect((await openDoses(token)).map(({ id, status }) => [id, status])).toEqual([
    [dose.id, "late"],
  ]);
});

test("HIS-2: a dose due today that isn't taken yet stays not taken when deleted, after its time changed", async () => {
  const token = await signUp();
  const { dose } = await eveningMovedToNoon(token);
  const deleted = await remove(token, dose);
  expect(deleted.doses).toMatchObject([{ id: dose.id, version: dose.version }]);
  expect((await openDoses(token)).map(({ id, status }) => [id, status])).toEqual([
    [dose.id, "late"],
  ]);
});

test("HIS-2: a dose deleted after its time is past gets one follow-up at most, not a run of late reminders", async () => {
  const token = await signUp();
  const { made, dose } = await eveningMovedToNoon(token);
  const [skipped] = await skip(token, [dose]);
  await remove(token, skipped!);
  const [row] = await server.doseRows(made.id);
  expect(row).toMatchObject({ id: dose.id, status: "pending", nextNotifyAt: null });
});

test("HIS-2: a paused or archived medicine's dose due today goes back to not taken in the history, off Today", async () => {
  const token = await signUp();
  const paused = await create(token);
  const archived = await create(token, { name: "Atenolol" });
  clock.now = "2026-12-04T12:00:00.000Z";
  const taken = await take(token, await openDoses(token), "2026-12-04T11:30:00.000Z");
  await call(token, "POST", `/medicines/${paused.id}/pause`, { until: null });
  await call(token, "POST", `/medicines/${archived.id}/archive`);
  for (const dose of (await history(token)).doses) await remove(token, dose);
  expect((await history(token)).doses.map(({ id, status }) => [id, status])).toEqual(
    taken.map(({ id }) => [id, "late"]),
  );
  expect(await server.doseMovements(paused.id)).toEqual([]);
  expect(await server.doseMovements(archived.id)).toEqual([]);
  expect(await openDoses(token)).toEqual([]);
});

test("HIS-2: an as-needed dose taken today leaves the history when deleted", async () => {
  const token = await signUp();
  const made = await create(token, {
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-01" }],
  });
  const taken = await call(token, "POST", `/medicines/${made.id}/doses`, {
    id: crypto.randomUUID(),
    amount: 1,
  });
  const [dose] = ((await taken.json()) as DoseChanges).doses;
  await remove(token, dose!);
  expect((await history(token)).doses).toEqual([]);
});

test("HIS-2: a stale version answers dose_changed; another account's dose is not found", async () => {
  const token = await signUp();
  await create(token);
  const [dose] = await take(token, await openDoses(token));
  const stale = await call(token, "PATCH", `/doses/${dose!.id}`, { version: 1, amount: 2 });
  expect(await errorOf(stale)).toEqual({ status: 409, error: "dose_changed" });
  const staleDelete = await call(token, "POST", "/doses/delete", {
    doses: [{ id: dose!.id, version: 1 }],
  });
  expect(await errorOf(staleDelete)).toEqual({ status: 409, error: "dose_changed" });
  const other = await signUp("bia@example.com");
  const foreign = await call(other, "PATCH", `/doses/${dose!.id}`, { version: 2, amount: 2 });
  expect(await errorOf(foreign)).toEqual({ status: 404, error: "dose_not_found" });
  expect((await history(token)).doses).toMatchObject([{ amount: 1, version: 2 }]);
});

test("HIS-3: a missed dose marked taken at 09:10 shows taken and the stock drops, even when paused", async () => {
  const token = await signUp();
  const made = await create(token, { schedules: [daily(["08:00", "20:00"])] });
  clock.now = "2026-12-05T13:00:00.000Z";
  await call(token, "POST", `/medicines/${made.id}/pause`, { until: null });
  const [morning, evening] = (await history(token)).doses;
  expect([morning?.status, evening?.status]).toEqual(["missed", "missed"]);
  const taken = await edit(token, morning!, {
    status: "taken",
    takenAt: "2026-12-04T09:10:00-03:00",
  });
  expect(taken.doses).toMatchObject([
    { status: "taken", takenAt: "2026-12-04T12:10:00.000Z", timing: "late" },
  ]);
  expect(taken.medicines).toMatchObject([{ stock: 29 }]);
  const skipped = await edit(token, evening!, { status: "skipped" });
  expect(skipped.doses).toMatchObject([{ status: "skipped" }]);
  expect(skipped.medicines).toMatchObject([{ stock: 29 }]);
  const backToMissed = await edit(token, taken.doses[0]!, { status: "missed" });
  expect(backToMissed.doses).toMatchObject([{ status: "missed", takenAt: null }]);
  expect(backToMissed.medicines).toMatchObject([{ stock: 30 }]);
});

test("a status the dose can't have is invalid input", async () => {
  const token = await signUp();
  await create(token);
  const asNeeded = await create(token, {
    name: "Dipirona",
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-01" }],
  });
  const [open] = await openDoses(token);
  const notMissedYet = await call(token, "PATCH", `/doses/${open!.id}`, {
    version: 1,
    status: "missed",
  });
  expect(await errorOf(notMissedYet)).toEqual({ status: 400, error: "invalid_input" });
  const timeWhileSkipped = await call(token, "PATCH", `/doses/${open!.id}`, {
    version: 1,
    status: "skipped",
    takenAt: "2026-12-04T09:00:00.000Z",
  });
  expect(await errorOf(timeWhileSkipped)).toEqual({ status: 400, error: "invalid_input" });
  const asNeededDose = await call(token, "POST", `/medicines/${asNeeded.id}/doses`, {
    id: crypto.randomUUID(),
    amount: 1,
  });
  const [dose] = ((await asNeededDose.json()) as DoseChanges).doses;
  const skipped = await call(token, "PATCH", `/doses/${dose!.id}`, {
    version: 1,
    status: "skipped",
  });
  expect(await errorOf(skipped)).toEqual({ status: 400, error: "invalid_input" });
});

test("an as-needed dose moved to the day before moves to that day with its stock movement", async () => {
  const token = await signUp();
  const made = await create(token, {
    name: "Dipirona",
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-01" }],
  });
  const response = await call(token, "POST", `/medicines/${made.id}/doses`, {
    id: crypto.randomUUID(),
    amount: 1,
  });
  const [dose] = ((await response.json()) as DoseChanges).doses;
  const moved = await edit(token, dose!, { takenAt: "2026-12-03T21:00:00-03:00" });
  expect(moved.doses).toMatchObject([
    { localDue: "2026-12-03T21:00", dueAt: "2026-12-04T00:00:00.000Z", timing: null },
  ]);
  expect((await history(token)).doses).toEqual([]);
  expect((await history(token, "2026-12-03")).doses).toMatchObject([{ id: dose!.id }]);
  expect(await server.movementRows(made.id)).toMatchObject([
    { kind: "adjust", quantity: 30 },
    { doseId: dose!.id, occurredAt: "2026-12-04T00:00:00.000Z", quantity: -1 },
  ]);
});

test("HIS-4: a refill edited from 30 to 20 drops the stock by 10, and deleting it by 20 more", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 5 });
  const refillId = await refill(token, made.id);
  const edited = await call(token, "PATCH", `/refills/${refillId}`, {
    quantity: 20,
    priceCents: null,
    currency: null,
    occurredAt: "2026-12-03T18:00:00-03:00",
  });
  expect(await edited.json()).toMatchObject({ stock: 25, lastPrice: null });
  expect((await history(token)).refills).toEqual([]);
  expect((await history(token, "2026-12-03")).refills).toEqual([
    {
      id: refillId,
      medicineId: made.id,
      quantity: 20,
      priceCents: null,
      currency: null,
      occurredAt: "2026-12-03T21:00:00.000Z",
    },
  ]);
  const deleted = await call(token, "DELETE", `/refills/${refillId}`);
  expect(await deleted.json()).toMatchObject({ stock: 5 });
  expect((await history(token, "2026-12-03")).refills).toEqual([]);
  expect(await server.stockRecord(made.id)).toEqual([
    { kind: "adjust", quantity: 5, priceCents: null, currency: null },
  ]);
});

test("TOD-14: deleting a refill doses already used stops the stock at 0", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 0 });
  const refillId = await refill(token, made.id, 1);
  await take(token, await openDoses(token));
  const deleted = await call(token, "DELETE", `/refills/${refillId}`);
  expect(await deleted.json()).toMatchObject({ stock: 0 });
  expect(await call(token, "GET", "/medicines").then((response) => response.json())).toMatchObject([
    { stock: 0 },
  ]);
});

test("TOD-14: a refill edited below what doses already used stops the stock at 0", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 0 });
  const refillId = await refill(token, made.id, 2);
  await take(token, await openDoses(token));
  const edited = await call(token, "PATCH", `/refills/${refillId}`, { quantity: 0.5 });
  expect(await edited.json()).toMatchObject({ stock: 0 });
  const restored = await call(token, "PATCH", `/refills/${refillId}`, { quantity: 30 });
  expect(await restored.json()).toMatchObject({ stock: 29.5 });
});

test("HIS-4: only the owner's refills can change, never a dose or a correction", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 5 });
  const refillId = await refill(token, made.id);
  await take(token, await openDoses(token));
  const halfPrice = await call(token, "PATCH", `/refills/${refillId}`, { priceCents: 100 });
  expect(await errorOf(halfPrice)).toEqual({ status: 400, error: "invalid_input" });
  const other = await signUp("bia@example.com");
  const foreign = await call(other, "DELETE", `/refills/${refillId}`);
  expect(await errorOf(foreign)).toEqual({ status: 404, error: "refill_not_found" });
  for (const row of await server.movementRows(made.id)) {
    if (row.kind === "refill") continue;
    const response = await call(token, "PATCH", `/refills/${row.id}`, { quantity: 99 });
    expect(await errorOf(response)).toEqual({ status: 404, error: "refill_not_found" });
  }
  expect(await call(token, "GET", "/medicines").then((response) => response.json())).toMatchObject([
    { stock: 34 },
  ]);
});

test.each([0, 0.5, null])(
  "correcting a dose taken with stock %s only charges the extra amount",
  async (stock) => {
    const token = await signUp();
    const made = await create(token, { stock });
    const [dose] = await take(token, await openDoses(token));
    if (stock === null) {
      const response = await call(token, "POST", `/medicines/${made.id}/stock`, {
        id: crypto.randomUUID(),
        kind: "adjust",
        count: 30,
      });
      expect(response.ok).toBe(true);
    } else await refill(token, made.id);
    const corrected = await edit(token, dose!, { takenAt: "2026-12-04T08:05:00-03:00" });
    expect(corrected.medicines).toMatchObject([{ stock: 30 }]);
    const increased = await edit(token, corrected.doses[0]!, { amount: 2 });
    expect(increased.medicines).toMatchObject([{ stock: 29 }]);
    expect((await edit(token, increased.doses[0]!, { amount: 1 })).medicines).toMatchObject([
      { stock: 30 },
    ]);
  },
);
