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
import { createTestApp, testOrigin } from "../../../testing.ts";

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

async function signIn(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery" }),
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

test("TOD-15: a new account has an empty Today, and after adding one it counts the doses left", async () => {
  const token = await signUp();
  expect(await readToday(token)).toEqual({
    date: today,
    timeZone: null,
    groups: [],
    missed: [],
    done: [],
    left: 0,
    remindersStopOn: null,
    remindersStopAt: null,
    remindersStopReason: null,
  });
  await create(token, { schedules: [daily(["08:00", "14:00", "20:00"])] });
  expect(await readToday(token)).toMatchObject({ timeZone: saoPaulo, left: 3 });
});

test("TOD-1: four medicines at 08:00 and two at 20:00 make one 08:00 group and one 20:00 group", async () => {
  const token = await signUp();
  for (const name of ["A", "B", "C", "D"]) await create(token, { name });
  for (const name of ["E", "F"]) await create(token, { name, schedules: [daily(["20:00"])] });
  const day = await readToday(token);
  expect(day.groups.map(({ time, dueAt, doses }) => [time, dueAt, doses.length])).toEqual([
    ["08:00", "2026-12-04T11:00:00.000Z", 4],
    ["20:00", "2026-12-04T23:00:00.000Z", 2],
  ]);
  expect(day.groups[0]?.doses[0]).toMatchObject({
    status: "pending",
    localDue: "2026-12-04T08:00",
    missedAt: "2026-12-05T11:00:00.000Z",
    amount: 1,
    source: "schedule",
    version: 1,
  });
  expect(day.left).toBe(6);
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
  expect(changes.medicines[0]).toMatchObject({ id: made.id, stock: 4 });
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

test("TOD-13: a dose taken with one session shows taken to another", async () => {
  const phone = await signUp();
  const tablet = await signIn();
  await create(phone);
  const doses = pendingOf(await readToday(phone));
  await act(phone, "take", doses);
  expect((await readToday(tablet)).done.map(({ id, status }) => [id, status])).toEqual([
    [doses[0]?.id, "taken"],
  ]);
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

test("a dose that isn't counted records a movement of 0, so a first count later lands right", async () => {
  const token = await signUp();
  const made = await create(token, { stock: null });
  await act(token, "take", pendingOf(await readToday(token)));
  expect(await stockOf(token, made.id)).toBeNull();
  const adjusted = await call(token, "POST", `/medicines/${made.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "adjust",
    count: 12,
  });
  expect(((await adjusted.json()) as Medicine).stock).toBe(12);
});

async function moveTo0900(token: string, made: Medicine, schedule: ScheduleInput) {
  clock.now = "2026-12-04T11:30:00.000Z";
  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: 1,
    schedules: [{ ...schedule, times: [{ time: "09:00", amount: 1 }] }],
  });
  return (await edited.json()) as Medicine;
}

test.each(["take", "skip"] as const)(
  "ADD-10: after a %s of 08:00, moving it to 09:00 keeps the past dose and adds none today",
  async (action) => {
    const token = await signUp();
    const schedule = daily(["08:00"]);
    const made = await create(token, { schedules: [schedule] });
    clock.now = "2026-12-04T11:10:00.000Z";
    await act(token, action, pendingOf(await readToday(token)));
    const medicine = await moveTo0900(token, made, schedule);
    expect(medicine.nextDoseAt).toBe("2026-12-05T12:00:00.000Z");
    const day = await readToday(token);
    expect(day.groups).toEqual([]);
    expect(day.done.map(({ localDue, status }) => [localDue, status])).toEqual([
      ["2026-12-04T08:00", action === "take" ? "taken" : "skipped"],
    ]);
    const tomorrow = await readToday(token, "2026-12-05");
    expect(pendingOf(tomorrow).map(({ localDue }) => localDue)).toEqual(["2026-12-05T09:00"]);
    expect((await server.doseRows(made.id)).map(({ localDue }) => localDue)).toEqual([
      "2026-12-04T08:00",
      "2026-12-05T09:00",
      "2026-12-06T09:00",
      "2026-12-07T09:00",
    ]);
  },
);

test("ADD-10: an 08:00 still open when moved to 09:00 moves to 09:00, no longer late, and reminds then", async () => {
  const token = await signUp();
  const schedule = daily(["08:00"]);
  const made = await create(token, { schedules: [schedule] });
  const [open] = pendingOf(await readToday(token));
  await moveTo0900(token, made, schedule);
  const day = await readToday(token);
  expect(pendingOf(day).map(({ id, localDue, status }) => [id, localDue, status])).toEqual([
    [open!.id, "2026-12-04T09:00", "pending"],
  ]);
  expect(day.left).toBe(1);
  const [row] = await server.doseRows(made.id);
  expect(row).toMatchObject({ id: open!.id, nextNotifyAt: "2026-12-04T12:00:00.000Z" });
});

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

test("08:00 taken, 12:00 open, changed to 12:00 and 16:00 at 09:00: the open dose stays at noon and reminds then", async () => {
  const { token, schedule, made } = await twiceDaily(["08:00", "12:00"]);
  clock.now = "2026-12-04T12:00:00.000Z";
  const [eight, noon] = pendingOf(await readToday(token));
  await act(token, "take", [eight!]);
  await retime(token, made, schedule, ["12:00", "16:00"]);
  expect(opened(await readToday(token))).toEqual([[noon!.id, "2026-12-04T12:00", "pending"]]);
  const rows = await server.doseRows(made.id);
  expect(rows.find(({ id }) => id === noon!.id)?.nextNotifyAt).toBe("2026-12-04T15:00:00.000Z");
});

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

test("08:00 taken, 20:00 open, changed to 20:00 and 22:00 at 13:00: the open dose stays at 20:00", async () => {
  const { token, schedule, made } = await twiceDaily(["08:00", "20:00"]);
  clock.now = "2026-12-04T11:05:00.000Z";
  const [eight, evening] = pendingOf(await readToday(token));
  await act(token, "take", [eight!]);
  clock.now = "2026-12-04T16:00:00.000Z";
  await retime(token, made, schedule, ["20:00", "22:00"]);
  expect(opened(await readToday(token))).toEqual([[evening!.id, "2026-12-04T20:00", "pending"]]);
});

const byTime = (day: Today) =>
  [...pendingOf(day), ...day.missed]
    .map(({ id, localDue, status }) => [id, localDue, status])
    .sort((a, b) => a[1]!.localeCompare(b[1]!));

test("08:00 and 20:00 open at 13:00, changed to 07:00 and 12:00: only noon remains open", async () => {
  const { token, schedule, made } = await twiceDaily(["08:00", "20:00"]);
  clock.now = "2026-12-04T16:00:00.000Z";
  const [, evening] = pendingOf(await readToday(token));
  await retime(token, made, schedule, ["07:00", "12:00"]);
  expect(byTime(await readToday(token))).toEqual([[evening!.id, "2026-12-04T12:00", "late"]]);
});

test("14:00 and 20:00 open at 13:00, changed to 07:00 and 12:00: only noon remains open", async () => {
  const { token, schedule, made } = await twiceDaily(["14:00", "20:00"]);
  clock.now = "2026-12-04T16:00:00.000Z";
  const [, evening] = pendingOf(await readToday(token));
  await retime(token, made, schedule, ["07:00", "12:00"]);
  expect(byTime(await readToday(token))).toEqual([[evening!.id, "2026-12-04T12:00", "late"]]);
});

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

test("adding 20:40 at 20:54 creates no retroactive reminder", async () => {
  const token = await signUp();
  const schedule = daily(["18:30"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T23:54:00.000Z";
  await readToday(token);
  await retime(token, made, schedule, ["18:30", "20:40"]);
  const rows = await server.doseRows(made.id);
  expect(rows.find(({ localDue }) => localDue === "2026-12-04T20:40")).toBeUndefined();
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

test("a medicine added at 10:06 whose 20:00 moves to 12:30 at 20:54 shows 12:30 late and no 08:00", async () => {
  clock.now = "2026-12-04T13:06:00.000Z";
  const token = await signUp();
  const schedule = daily(["08:00", "20:00"]);
  const made = await create(token, { schedules: [schedule] });
  clock.now = "2026-12-04T23:54:00.000Z";
  const [open] = pendingOf(await readToday(token));
  await retime(token, made, schedule, ["08:00", "12:30"]);
  expect(
    pendingOf(await readToday(token)).map(({ id, localDue, status }) => [id, localDue, status]),
  ).toEqual([[open!.id, "2026-12-04T12:30", "late"]]);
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

test("SCH-10: every 6 hours after the last dose; taken at 09:10, the next is due at 15:10", async () => {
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

test("REM-14: a paused or archived medicine records no dose, and Today stops offering it", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 5 });
  clock.now = "2026-12-04T11:05:00.000Z";
  const doses = pendingOf(await readToday(token));
  await call(token, "POST", `/medicines/${made.id}/pause`, { until: null });
  expect(
    await errorOf(await call(token, "POST", "/doses/take", { doses: versions(doses) })),
  ).toEqual({
    status: 409,
    error: "medicine_paused",
  });
  expect(await stockOf(token, made.id)).toBe(5);
  expect((await server.doseRows(made.id)).map(({ status }) => status)).toEqual(["pending"]);
  expect((await readToday(token)).left).toBe(0);

  await call(token, "POST", `/medicines/${made.id}/archive`);
  expect(
    await errorOf(await call(token, "POST", "/doses/skip", { doses: versions(doses) })),
  ).toEqual({
    status: 409,
    error: "medicine_archived",
  });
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

test("LIF-5: a course ending today at 12:00 has no dose after it", async () => {
  const token = await signUp();
  const made = await create(token, {
    schedules: [daily(["08:00", "20:00"])],
    courseEndsAt: "2026-12-04T12:00:00-03:00",
  });
  expect((await server.doseRows(made.id)).map(({ localDue }) => localDue)).toEqual([
    "2026-12-04T08:00",
  ]);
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

test("a stale version answers 409 dose_changed and records nothing; the same take twice is fine", async () => {
  const token = await signUp();
  const made = await create(token, { stock: 5 });
  const doses = pendingOf(await readToday(token));
  const taken = await act(token, "take", doses);
  expect((await act(token, "take", doses)).doses).toEqual(taken.doses);
  expect(await stockOf(token, made.id)).toBe(4);
  await act(token, "undo", taken.doses);
  expect(
    await errorOf(await call(token, "POST", "/doses/skip", { doses: versions(doses) })),
  ).toEqual({
    status: 409,
    error: "dose_changed",
  });
  expect((await server.doseRows(made.id))[0]?.status).toBe("pending");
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

test("a late 23:00 dose still shows on the next day's Today until it counts as missed", async () => {
  const token = await signUp();
  await create(token, { schedules: [daily(["23:00"])] });
  clock.now = "2026-12-05T03:30:00.000Z";
  const day = await readToday(token, "2026-12-05");
  expect(pendingOf(day).map(({ localDue, status }) => [localDue, status])).toEqual([
    ["2026-12-04T23:00", "late"],
    ["2026-12-05T23:00", "pending"],
  ]);
});

test("taking needs a signed-in account and a free change budget; reading Today still works", async () => {
  expect(await errorOf(await server.fetch(`${testOrigin}/api/today?date=${today}`))).toEqual({
    status: 401,
    error: "not_signed_in",
  });
  const token = await signUp();
  await create(token);
  const doses = pendingOf(await readToday(token));
  server.blocked.changes = true;
  expect(
    await errorOf(await call(token, "POST", "/doses/take", { doses: versions(doses) })),
  ).toEqual({
    status: 429,
    error: "too_many_changes",
  });
  expect((await readToday(token)).left).toBe(1);
});

test("reading another day's Today saves no doses outside today and the next 3 days", async () => {
  const token = await signUp();
  const made = await create(token);
  const saved = (await server.doseRows(made.id)).map(({ localDue }) => localDue);
  expect(pendingOf(await readToday(token, "2027-12-04"))).toEqual([]);
  expect((await readToday(token, "2026-11-27")).missed).toEqual([]);
  expect((await server.doseRows(made.id)).map(({ localDue }) => localDue)).toEqual(saved);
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

test.each([
  { before: ["08:00", "14:00", "20:00"], after: ["14:00", "20:00"] },
  { before: ["08:00", "14:00", "20:00"], after: ["15:00", "21:00"] },
  { before: ["08:00", "20:00"], after: ["21:00"] },
])(
  "removing a taken morning time keeps the remaining doses at $after",
  async ({ before, after }) => {
    const { token, schedule, made } = await twiceDaily(before);
    clock.now = "2026-12-04T12:00:00.000Z";
    const [eight, ...remaining] = pendingOf(await readToday(token));
    await act(token, "take", [eight!]);
    await retime(token, made, schedule, after);
    const day = await readToday(token);
    expect(opened(day)).toEqual(
      remaining.map(({ id }, i) => [id, today + "T" + after[i], "pending"]),
    );
    expect(day.done.map(({ id }) => id)).toEqual([eight!.id]);
  },
);

test("moving 16:00 to 08:00 and 12:00 at 14:00 only moves to the still-open noon dose", async () => {
  const { token, schedule, made } = await twiceDaily(["16:00"]);
  clock.now = "2026-12-04T17:00:00.000Z";
  const [four] = pendingOf(await readToday(token));
  await retime(token, made, schedule, ["08:00", "12:00"]);
  expect(byTime(await readToday(token))).toEqual([[four!.id, "2026-12-04T12:00", "late"]]);
});

test("adding an earlier time to yesterday's schedule doesn't backfill it", async () => {
  const { token, schedule, made } = await twiceDaily(["08:00"]);
  clock.now = "2026-12-05T18:00:00.000Z";
  await retime(token, made, schedule, ["08:00", "10:00"]);
  expect((await server.doseRows(made.id)).map((row) => row.localDue)).not.toContain(
    "2026-12-05T10:00",
  );
});

test.each(["scheduled", "as needed"])(
  "two concurrent %s takes share the last pill",
  async (kind) => {
    const token = await signUp();
    const made = await create(token, {
      stock: 1,
      schedules: [
        kind === "scheduled"
          ? daily(["08:00", "09:00"])
          : { id: crypto.randomUUID(), kind: "as_needed", startsOn: today },
      ],
    });
    const [first, second] = pendingOf(await readToday(token));
    const path = first ? "/doses/take" : `/medicines/${made.id}/doses`;
    const body = (dose?: Dose) =>
      dose ? { doses: versions([dose]) } : { id: crypto.randomUUID(), amount: 1 };
    const store = doseStore(server.db);
    async function takeLastPill() {
      const other = await call(token, "POST", path, body(second));
      expect(other.ok).toBe(true);
    }
    const response = await server.fetchWith(
      {
        doses: {
          ...store,
          async resolve(...args) {
            await takeLastPill();
            return store.resolve(...args);
          },
          async insertAsNeeded(...args) {
            await takeLastPill();
            return store.insertAsNeeded(...args);
          },
        },
      },
      `${testOrigin}/api${path}`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify(body(first)),
      },
    );
    expect(response.ok).toBe(true);
    expect(await stockOf(token, made.id)).toBe(0);
    expect((await server.doseMovements(made.id)).map((m) => m.quantity).sort()).toEqual([-1, 0]);
  },
);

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
    expect(await retry.json()).toMatchObject({ applied: [] });
  },
);
