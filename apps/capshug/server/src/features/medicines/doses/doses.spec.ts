import {
  timeZoneHeader,
  type CreateMedicine,
  type Dose,
  type DoseChanges,
  type Medicine,
  type ScheduleInput,
  type Today,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { doseStore } from "./store.ts";
import { createTestApp, testOrigin } from "../../../../testing.ts";

const clock = { now: "2026-12-04T10:00:00.000Z" };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.reset();
});

const saoPaulo = "America/Sao_Paulo";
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

function daily(times: (string | [string, number])[]): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn: "2026-12-01",
    times: times.map((time) =>
      typeof time === "string" ? { time, amount: 1 } : { time: time[0], amount: time[1] },
    ),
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
      [timeZoneHeader]: saoPaulo,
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

async function readToday(token: string, date = today) {
  const response = await call(token, "GET", `/today?date=${date}`);
  expect(response.status).toBe(200);
  return (await response.json()) as Today;
}

function pendingOf(day: Today) {
  return day.groups.flatMap(({ doses }) => doses);
}

function versions(doses: Dose[]) {
  return doses.map(({ id, version }) => ({ id, version }));
}

async function act(
  token: string,
  action: "take" | "skip" | "undo" | "snooze",
  doses: Dose[],
  extra: Record<string, unknown> = {},
) {
  const response = await call(token, "POST", `/doses/${action}`, {
    doses: versions(doses),
    ...extra,
  });
  expect(response.status).toBe(200);
  return (await response.json()) as DoseChanges;
}

async function stockOf(token: string, medicineId: string) {
  const response = await call(token, "GET", "/medicines");
  const medicines = (await response.json()) as Medicine[];
  return medicines.find(({ id }) => id === medicineId)?.stock;
}

test("SCH-1: a daily 08:00 medicine has its doses saved at 08:00 for the next 3 days", async () => {
  const token = await signUp();
  const made = await create(token);
  expect((await server.doseRows(made.id)).map(({ localDue, dueAt }) => [localDue, dueAt])).toEqual([
    ["2026-12-04T08:00", "2026-12-04T11:00:00.000Z"],
    ["2026-12-05T08:00", "2026-12-05T11:00:00.000Z"],
    ["2026-12-06T08:00", "2026-12-06T11:00:00.000Z"],
    ["2026-12-07T08:00", "2026-12-07T11:00:00.000Z"],
  ]);
  expect(made.nextDoseAt).toBe("2026-12-04T11:00:00.000Z");
});

test("TOD-2: Took all records every dose of the group, and stock drops for each", async () => {
  const token = await signUp();
  const made = [];
  for (const name of ["A", "B", "C", "D"]) made.push(await create(token, { name, stock: 10 }));
  clock.now = "2026-12-04T11:05:00.000Z";
  const group = (await readToday(token)).groups[0]?.doses ?? [];
  const changes = await act(token, "take", group);
  expect(changes.doses.map(({ status, takenAt, timing }) => [status, takenAt, timing])).toEqual(
    group.map(() => ["taken", clock.now, "on_time"]),
  );
  expect(changes.medicines.map(({ stock }) => stock)).toEqual([9, 9, 9, 9]);
  const day = await readToday(token);
  expect(day.groups).toEqual([]);
  expect(day.done).toHaveLength(4);
  for (const { id } of made) expect(await stockOf(token, id)).toBe(9);
});

test("SCH-3: 1 at 08:00 and 2 at 20:00; taking both subtracts 3 from stock", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 10, schedules: [daily(["08:00", ["20:00", 2]])] });
  const doses = pendingOf(await readToday(token));
  expect(doses.map(({ amount }) => amount)).toEqual([1, 2]);
  await act(token, "take", doses);
  expect(await stockOf(token, made.id)).toBe(7);
  expect(await server.doseMovements(made.id)).toEqual([
    { doseId: doses[0]?.id, quantity: -1 },
    { doseId: doses[1]?.id, quantity: -2 },
  ]);
});

test("TOD-5 and TOD-6: one dose taken, even 2 hours early, says it was early", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 5, schedules: [daily(["08:00", "20:00"])] });
  clock.now = "2026-12-04T21:00:00.000Z";
  const [, evening] = pendingOf(await readToday(token));
  const changes = await act(token, "take", evening ? [evening] : []);
  expect(changes.doses).toMatchObject([
    { status: "taken", timing: "early", localDue: "2026-12-04T20:00" },
  ]);
  expect(changes.medicines[0]).toMatchObject({
    id: made.id,
    stock: 4,
    nextDoseAt: "2026-12-05T11:00:00.000Z",
  });
  const day = await readToday(token);
  expect(day.done.map(({ localDue }) => localDue)).toEqual(["2026-12-04T20:00"]);
  expect(day.left).toBe(1);
});

test("TOD-10: pending at +10 minutes, late at +40, missed once the next dose arrives", async () => {
  const token = await signUp();
  await create(token, { schedules: [daily(["08:00", "20:00"])] });
  const states = [];
  for (const now of [
    "2026-12-04T11:10:00.000Z",
    "2026-12-04T11:40:00.000Z",
    "2026-12-04T23:00:00.000Z",
  ]) {
    clock.now = now;
    const day = await readToday(token);
    states.push(
      [...pendingOf(day), ...day.missed]
        .filter(({ localDue }) => localDue === "2026-12-04T08:00")
        .map(({ status }) => status)[0],
    );
  }
  expect(states).toEqual(["pending", "late", "missed"]);
});

test("TOD-11: the scheduled job saves a dose past its window as missed, without a read", async () => {
  const token = await signUp();
  const made = await create(token, { schedules: [daily(["08:00", "20:00"])] });
  clock.now = "2026-12-04T23:00:00.000Z";
  await server.runJob();
  const rows = await server.doseRows(made.id);
  expect(
    rows.slice(0, 2).map(({ localDue, status, nextNotifyAt }) => [localDue, status, nextNotifyAt]),
  ).toEqual([
    ["2026-12-04T08:00", "missed", null],
    ["2026-12-04T20:00", "pending", "2026-12-04T23:30:00.000Z"],
  ]);
});

test("TOD-3: a missed dose stays on Today and can be taken at 08:40", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 3, schedules: [daily(["08:00", "20:00"])] });
  clock.now = "2026-12-04T23:10:00.000Z";
  const day = await readToday(token);
  expect(day.missed.map(({ localDue, status }) => [localDue, status])).toEqual([
    ["2026-12-04T08:00", "missed"],
  ]);
  const changes = await act(token, "take", day.missed, { takenAt: "2026-12-04T08:40:00-03:00" });
  expect(changes.doses).toMatchObject([
    { status: "taken", takenAt: "2026-12-04T11:40:00.000Z", timing: "late" },
  ]);
  const after = await readToday(token);
  expect(after.missed).toEqual([]);
  expect(after.done.map(({ localDue }) => localDue)).toEqual(["2026-12-04T08:00"]);
  expect(await stockOf(token, made.id)).toBe(2);
});

test("a take dated ahead by a fast phone clock is recorded as taken now", async () => {
  const token = await signUp();
  await create(token, {});
  clock.now = "2026-12-04T11:10:00.000Z";
  const doses = pendingOf(await readToday(token)).map(({ id, version }) => ({ id, version }));
  const taken = await call(token, "POST", "/doses/take", {
    doses,
    takenAt: "2026-12-04T15:00:00.000Z",
  });
  expect(((await taken.json()) as DoseChanges).doses).toMatchObject([{ takenAt: clock.now }]);
});

test("TOD-8: a skipped dose leaves the stock alone and shows as skipped", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 5 });
  const doses = pendingOf(await readToday(token));
  const changes = await act(token, "skip", doses);
  expect(changes.doses.map(({ status }) => status)).toEqual(["skipped"]);
  expect(await stockOf(token, made.id)).toBe(5);
  expect((await readToday(token)).done.map(({ status }) => status)).toEqual(["skipped"]);
});

test("TOD-12: Took all, then Undo, brings all four back to pending and restores the stock", async () => {
  const token = await signUp();
  const made = [];
  for (const name of ["A", "B", "C", "D"]) made.push(await create(token, { name, stock: 10 }));
  const group = pendingOf(await readToday(token));
  const taken = await act(token, "take", group);
  const undone = await act(token, "undo", taken.doses);
  expect(undone.doses.map(({ status, takenAt }) => [status, takenAt])).toEqual(
    group.map(() => ["pending", null]),
  );
  expect(undone.doses.map(({ version }) => version)).toEqual(group.map(() => 3));
  expect(undone.medicines.map(({ stock }) => stock)).toEqual([10, 10, 10, 10]);
  for (const { id } of made) expect(await server.doseMovements(id)).toEqual([]);
  expect((await readToday(token)).left).toBe(4);

  const skipped = await act(token, "skip", undone.doses);
  const back = await act(token, "undo", skipped.doses);
  expect(back.doses.map(({ status }) => status)).toEqual(group.map(() => "pending"));
});

test("TOD-14: with no stock left, Take still records the dose and stock stays at 0", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 0 });
  const doses = pendingOf(await readToday(token));
  const changes = await act(token, "take", doses);
  expect(changes.doses.map(({ status }) => status)).toEqual(["taken"]);
  expect(changes.medicines[0]?.stock).toBe(0);
  expect(await server.doseMovements(made.id)).toEqual([{ doseId: doses[0]?.id, quantity: 0 }]);
});

test("stock stops at 0 when Took all has two doses of one medicine and one left", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 1, schedules: [daily(["08:00"]), daily(["08:00"])] });
  const doses = pendingOf(await readToday(token));
  expect(doses).toHaveLength(2);
  await act(token, "take", doses);
  expect(await stockOf(token, made.id)).toBe(0);
  expect((await server.doseMovements(made.id)).map(({ quantity }) => quantity)).toEqual([-1, 0]);
});

test("STK-1 and STK-2: stock 30, take two doses, undo one → 29, matching the movements", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 30, schedules: [daily(["08:00", "20:00"])] });
  const doses = pendingOf(await readToday(token));
  await act(token, "take", doses);
  expect(await stockOf(token, made.id)).toBe(28);
  const [first] = (await readToday(token)).done;
  await act(token, "undo", first ? [first] : []);
  expect(await stockOf(token, made.id)).toBe(29);
  const total = (await server.stockRecord(made.id)).reduce(
    (sum, { quantity }) => sum + quantity,
    0,
  );
  expect(total).toBe(29);
});

async function moveTo0900(token: string, made: Medicine, schedule: ScheduleInput) {
  clock.now = "2026-12-04T11:30:00.000Z";
  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: 1,
    schedules: [{ ...schedule, times: [{ time: "09:00", amount: 1 }] }],
  });
  return (await edited.json()) as Medicine;
}

test("a snoozed 08:00 moved to 09:00 drops the snooze and reminds at 09:00", async () => {
  const token = await signUp();
  const schedule = daily(["08:00"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T11:25:00.000Z";
  await act(token, "snooze", pendingOf(await readToday(token)), { minutes: 15 });
  await moveTo0900(token, made, schedule);
  const [moved] = pendingOf(await readToday(token));
  expect(moved).toMatchObject({ localDue: "2026-12-04T09:00", snoozedUntil: null });
  const [row] = await server.doseRows(made.id);
  expect(row?.nextNotifyAt).toBe("2026-12-04T12:00:00.000Z");
});

async function retime(
  token: string,
  made: { id: string; version: number },
  schedule: ReturnType<typeof daily>,
  times: string[],
) {
  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    schedules: [{ ...schedule, times: times.map((time) => ({ time, amount: 1 })) }],
  });
  expect(edited.status).toBe(200);
}

async function twiceDaily(times: string[]) {
  clock.now = "2026-12-04T10:00:00.000Z";
  const token = await signUp();
  const schedule = daily(times);
  const made = await create(token, { schedules: [schedule] });
  return { token, schedule, made };
}

const opened = (day: Today) =>
  pendingOf(day).map(({ id, localDue, status }) => [id, localDue, status]);

test("08:00 and 12:00 both open, changed to 12:00 and 16:00 at 09:00: noon keeps its dose and 08:00 moves to 16:00", async () => {
  const { token, schedule, made } = await twiceDaily(["08:00", "12:00"]);
  clock.now = "2026-12-04T12:00:00.000Z";
  const [eight, noon] = pendingOf(await readToday(token));
  await retime(token, made, schedule, ["12:00", "16:00"]);
  expect(opened(await readToday(token))).toEqual([
    [noon!.id, "2026-12-04T12:00", "pending"],
    [eight!.id, "2026-12-04T16:00", "pending"],
  ]);
});

const byTime = (day: Today) =>
  [...pendingOf(day), ...day.missed]
    .map(({ id, localDue, status }) => [id, localDue, status])
    .sort((a, b) => a[1]!.localeCompare(b[1]!));

test("a dose the job already marked missed takes its new time too, and is open again when that time is ahead", async () => {
  const { token, schedule, made } = await twiceDaily(["08:00", "12:00"]);
  clock.now = "2026-12-04T16:00:00.000Z";
  const day = await readToday(token);
  const [eight, noon] = [...day.missed, ...pendingOf(day)];
  expect([eight?.localDue, noon?.localDue]).toEqual(["2026-12-04T08:00", "2026-12-04T12:00"]);
  await server.runJob(clock.now);
  expect((await server.doseRows(made.id)).find(({ id }) => id === eight!.id)?.status).toBe(
    "missed",
  );
  await retime(token, made, schedule, ["14:00", "16:00"]);
  expect(byTime(await readToday(token))).toEqual([
    [eight!.id, "2026-12-04T14:00", "pending"],
    [noon!.id, "2026-12-04T16:00", "pending"],
  ]);
});

test("a dose moved to a time that passed 14 minutes ago gets its one follow-up reminder", async () => {
  const token = await signUp();
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T23:54:00.000Z";
  await readToday(token);
  await retime(token, made, schedule, ["20:40"]);
  const [row] = await server.doseRows(made.id);
  expect(row).toMatchObject({
    localDue: "2026-12-04T20:40",
    nextNotifyAt: "2026-12-05T00:10:00.000Z",
  });
});

test("changing only 20:00 keeps the 08:00 dose's snooze and reminder", async () => {
  const token = await signUp();
  const schedule = daily(["08:00", "20:00"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T11:25:00.000Z";
  const [eight] = pendingOf(await readToday(token));
  await act(token, "snooze", [eight!], { minutes: 15 });
  const [before] = await server.doseRows(made.id);
  clock.now = "2026-12-04T11:30:00.000Z";
  await retime(token, made, schedule, ["08:00", "21:00"]);
  const [after] = await server.doseRows(made.id);
  expect(after).toMatchObject({ id: eight!.id, nextNotifyAt: "2026-12-04T11:40:00.000Z" });
  expect(before?.nextNotifyAt).toBe(after?.nextNotifyAt);
  expect(pendingOf(await readToday(token))[0]).toMatchObject({
    id: eight!.id,
    snoozedUntil: "2026-12-04T11:40:00.000Z",
  });
});

async function eveningMovedToNoon(token: string) {
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T23:54:00.000Z";
  const [open] = pendingOf(await readToday(token));
  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    schedules: [{ ...schedule, times: [{ time: "12:30", amount: 1 }] }],
  });
  expect(edited.status).toBe(200);
  return { made, open: open! };
}

test("ISS-462: 18:30 changed to 12:30 at 20:54 moves today's open dose to 12:30, late, with no late reminders", async () => {
  const token = await signUp();
  const { made, open } = await eveningMovedToNoon(token);
  const day = await readToday(token);
  expect(pendingOf(day).map(({ id, localDue, status }) => [id, localDue, status])).toEqual([
    [open.id, "2026-12-04T12:30", "late"],
  ]);
  expect(pendingOf(day)[0]?.missedAt).toBe("2026-12-05T15:30:00.000Z");
  const [row] = await server.doseRows(made.id);
  expect(row).toMatchObject({ id: open.id, nextNotifyAt: null });
});

test("ISS-462: after the move, reading again, the job and the next morning change nothing on that day", async () => {
  const token = await signUp();
  const { made, open } = await eveningMovedToNoon(token);
  const settled = (rows: { id: string; localDue: string; status: string }[]) =>
    rows
      .filter(({ localDue }) => localDue.startsWith(today))
      .map(({ id, localDue, status }) => [id, localDue, status]);
  const first = settled(await server.doseRows(made.id));
  expect(first).toEqual([[open.id, "2026-12-04T12:30", "pending"]]);
  await readToday(token);
  await readToday(token);
  await server.runJob(clock.now);
  expect(settled(await server.doseRows(made.id))).toEqual(first);
  clock.now = "2026-12-05T11:00:00.000Z";
  await readToday(token, "2026-12-05");
  await server.runJob(clock.now);
  expect(settled(await server.doseRows(made.id))).toEqual(first);
  expect(pendingOf(await readToday(token, "2026-12-05")).map(({ localDue }) => localDue)).toEqual([
    "2026-12-04T12:30",
    "2026-12-05T12:30",
  ]);
});

test("ISS-462: yesterday's open dose stays at its old time when the time changes today", async () => {
  clock.now = "2026-12-03T10:00:00.000Z";
  const token = await signUp();
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T23:54:00.000Z";
  await readToday(token);
  await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    schedules: [{ ...schedule, times: [{ time: "12:30", amount: 1 }] }],
  });
  const rows = await server.doseRows(made.id);
  expect(rows.slice(0, 2).map(({ localDue }) => localDue)).toEqual([
    "2026-12-03T18:30",
    "2026-12-04T12:30",
  ]);
});

test("ISS-462: an edit that doesn't touch the times leaves today's doses as they were", async () => {
  const token = await signUp();
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T23:54:00.000Z";
  const before = pendingOf(await readToday(token));
  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    name: "Losartana 50 mg",
    color: "blue",
    schedules: [schedule],
  });
  expect(edited.status).toBe(200);
  expect(pendingOf(await readToday(token))).toEqual(before);
});

test("SCH-10: every 6 hours after the last dose; 08:00 taken at 09:10 makes the next 15:10, and skipped 14:00", async () => {
  const token = await signUp();
  const made = await create(token, {
    schedules: [
      {
        id: crypto.randomUUID(),
        kind: "after_last",
        startsOn: today,
        everyHours: 6,
        first: { time: "08:00", amount: 1 },
      },
    ],
  });
  clock.now = "2026-12-04T12:10:00.000Z";
  const changes = await act(token, "take", pendingOf(await readToday(token)));
  expect(changes.medicines[0]?.nextDoseAt).toBe("2026-12-04T18:10:00.000Z");
  expect(pendingOf(await readToday(token)).map(({ localDue }) => localDue)).toEqual([
    "2026-12-04T15:10",
  ]);
  await act(token, "undo", changes.doses);
  expect(
    (await server.doseRows(made.id)).map(({ localDue, status }) => [localDue, status]),
  ).toEqual([["2026-12-04T08:00", "pending"]]);
  await act(token, "skip", pendingOf(await readToday(token)));
  expect(pendingOf(await readToday(token)).map(({ localDue }) => localDue)).toEqual([
    "2026-12-04T14:00",
  ]);
});

test("SCH-11: an as-needed dose is recorded with its amount, once per id, and Undo deletes it", async () => {
  const token = await signUp();
  const made = await create(token, {
    stock: 10,
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: today }],
  });
  expect(await server.doseRows(made.id)).toEqual([]);
  const dose = { id: crypto.randomUUID(), amount: 2 };
  const taken = await call(token, "POST", `/medicines/${made.id}/doses`, dose);
  expect(taken.status).toBe(201);
  const changes = (await taken.json()) as DoseChanges;
  expect(changes.doses).toMatchObject([
    {
      id: dose.id,
      amount: 2,
      status: "taken",
      source: "as_needed",
      scheduleId: null,
      timing: null,
    },
  ]);
  expect(changes.medicines[0]?.stock).toBe(8);
  const replay = await call(token, "POST", `/medicines/${made.id}/doses`, dose);
  expect(((await replay.json()) as DoseChanges).doses).toEqual(changes.doses);
  expect(await stockOf(token, made.id)).toBe(8);
  expect((await readToday(token)).done.map(({ id }) => id)).toEqual([dose.id]);

  const undone = await act(token, "undo", changes.doses);
  expect(undone.doses).toEqual([]);
  expect(undone.medicines[0]?.stock).toBe(10);
  expect(await server.doseRows(made.id)).toEqual([]);

  const scheduled = await create(token);
  expect(
    await errorOf(
      await call(token, "POST", `/medicines/${scheduled.id}/doses`, {
        id: crypto.randomUUID(),
        amount: 1,
      }),
    ),
  ).toEqual({ status: 409, error: "medicine_not_as_needed" });
});

test("LIF-1 and LIF-2: a pause until tomorrow 08:00 holds doses until then, and Resume brings them back", async () => {
  const token = await signUp();
  const made = await create(token, { schedules: [daily(["08:00", "20:00"])] });
  clock.now = "2026-12-04T12:00:00.000Z";
  await call(token, "POST", `/medicines/${made.id}/pause`, { until: "2026-12-05T08:00:00-03:00" });
  const dues = async () => (await server.doseRows(made.id)).map(({ localDue }) => localDue);
  expect((await dues()).slice(0, 3)).toEqual([
    "2026-12-04T08:00",
    "2026-12-05T08:00",
    "2026-12-05T20:00",
  ]);
  await call(token, "POST", `/medicines/${made.id}/resume`);
  expect((await dues()).slice(0, 3)).toEqual([
    "2026-12-04T08:00",
    "2026-12-04T20:00",
    "2026-12-05T08:00",
  ]);
});

test("LIF-3: archiving drops its future doses and keeps the taken ones, and Today hides it", async () => {
  const token = await signUp();
  const made = await create(token);
  await act(token, "take", pendingOf(await readToday(token)));
  await call(token, "POST", `/medicines/${made.id}/archive`);
  expect((await server.doseRows(made.id)).map(({ status }) => status)).toEqual(["taken"]);
  expect(await readToday(token)).toMatchObject({ groups: [], done: [], left: 0 });
  await call(token, "POST", `/medicines/${made.id}/restore`);
  expect(await server.doseRows(made.id)).toHaveLength(4);
});

test("LIF-6: stopping at 0 with 2 left finishes the medicine after two doses, and doses stop", async () => {
  const token = await signUp();
  const made = await create(token, {
    stock: 2,
    courseEndsAtStock: 0,
    schedules: [daily(["08:00", "20:00"])],
  });
  const changes = await act(token, "take", pendingOf(await readToday(token)));
  expect(changes.medicines[0]).toMatchObject({ stock: 0, finished: true, nextDoseAt: null });
  expect((await server.doseRows(made.id)).map(({ status }) => status)).toEqual(["taken", "taken"]);
});

test("another account's dose is not found, and a repeated id is invalid", async () => {
  const token = await signUp();
  await create(token);
  const doses = pendingOf(await readToday(token));
  const other = await signUp("bia@example.com");
  expect(
    await errorOf(await call(other, "POST", "/doses/take", { doses: versions(doses) })),
  ).toEqual({
    status: 404,
    error: "dose_not_found",
  });
  const twice = [...versions(doses), ...versions(doses)];
  expect(await errorOf(await call(token, "POST", "/doses/take", { doses: twice }))).toEqual({
    status: 400,
    error: "invalid_input",
  });
});

test("LIF-4: restoring at noon brings back no dose from the hours it was archived", async () => {
  const token = await signUp();
  const made = await create(token);
  await call(token, "POST", `/medicines/${made.id}/archive`);
  clock.now = "2026-12-04T15:00:00.000Z";
  const restored = await call(token, "POST", `/medicines/${made.id}/restore`);
  expect(((await restored.json()) as Medicine).pause).toBeNull();
  const day = await readToday(token);
  expect([...pendingOf(day), ...day.missed]).toEqual([]);
  expect(pendingOf(await readToday(token, "2026-12-05")).map(({ localDue }) => localDue)).toEqual([
    "2026-12-05T08:00",
  ]);
});

test("a Take sent again after its answer was lost still reports its doses, and another Take of them doesn't", async () => {
  const token = await signUp();
  await create(token, { stock: 10, schedules: [daily(["08:00"])] });
  const [dose] = pendingOf(await readToday(token));
  const body = { doses: versions([dose!]), takenAt: "2026-12-04T09:59:00.000Z" };
  const applied = async (sent: typeof body) =>
    ((await (await call(token, "POST", "/doses/take", sent)).json()) as { applied: string[] })
      .applied;
  expect(await applied(body)).toEqual([dose!.id]);
  expect(await applied(body)).toEqual([dose!.id]);
  expect(await applied({ ...body, takenAt: "2026-12-04T09:58:00.000Z" })).toEqual([]);
});

test.each(["take", "skip"])(
  "%s reports only the doses this request actually changed",
  async (action) => {
    const token = await signUp();
    await create(token, { stock: 10, schedules: [daily(["08:00", "09:00"])] });
    const pending = pendingOf(await readToday(token));
    const path = "/doses/" + action;
    const body = { doses: versions(pending) };
    const store = doseStore(server.db);
    const response = await server.fetchWith(
      {
        doses: {
          ...store,
          async resolve(...args) {
            const other = await call(token, "POST", path, { doses: body.doses.slice(0, 1) });
            expect(other.ok).toBe(true);
            return store.resolve(...args);
          },
        },
      },
      testOrigin + "/api" + path,
      {
        method: "POST",
        headers: { authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    expect(await response.json()).toMatchObject({ applied: [pending[1]?.id] });
    const retry = await call(token, "POST", path, body);
    expect(await retry.json()).toMatchObject({
      applied: action === "skip" ? pending.map(({ id }) => id) : [],
    });
  },
);
