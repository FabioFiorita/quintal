import {
  timeZoneHeader,
  type Achievements,
  type CreateMedicine,
  type DoseChanges,
  type History,
  type Medicine,
  type ScheduleInput,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const evening = "2026-12-04T22:00:00.000Z";
const clock = { now: evening };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = evening;
  await server.reset();
});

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
      [timeZoneHeader]: "America/Sao_Paulo",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function json<T>(response: Response, status = 200) {
  expect(response.status).toBe(status);
  return (await response.json()) as T;
}

function daily(startsOn: string): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn,
    times: [{ time: "08:00", amount: 1 }],
    every: 1,
    unit: "day",
  };
}

function daysFrom(from: string, count: number) {
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.parse(`${from}T12:00:00Z`) + index * 86_400_000).toISOString().slice(0, 10),
  );
}

async function create(token: string, startsOn: string, schedule = daily(startsOn)) {
  const saved = clock.now;
  clock.now = `${startsOn}T10:00:00.000Z`;
  const made = await json<Medicine>(
    await call(token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      name: "Losartana",
      form: "pill",
      schedules: [schedule],
    } satisfies CreateMedicine),
    201,
  );
  for (const date of daysFrom(startsOn, 15).filter((day) => day <= saved.slice(0, 10))) {
    clock.now = `${date}T10:00:00.000Z`;
    await json(await call(token, "GET", `/today?date=${date}`));
  }
  clock.now = saved;
  return made;
}

async function doseOn(token: string, medicineId: string, date: string) {
  const day = await json<History>(await call(token, "GET", `/history?date=${date}`));
  const dose = day.doses.find((found) => found.medicineId === medicineId);
  if (!dose) throw new Error(`No dose of ${medicineId} on ${date}`);
  return dose;
}

async function takeAt(token: string, medicineId: string, date: string, time: string) {
  const dose = await doseOn(token, medicineId, date);
  await json<DoseChanges>(
    await call(token, "PATCH", `/doses/${dose.id}`, {
      version: dose.version,
      status: "taken",
      takenAt: `${date}T${time}:00-03:00`,
    }),
  );
}

async function achievements(token: string) {
  return json<Achievements>(await call(token, "GET", "/achievements"));
}

function badgesOf({ earned }: Achievements) {
  return earned.map(({ badge }) => badge);
}

test("ACH-1: ten doses on time earn onTimeTotal10, and late doses don't count toward it", async () => {
  const ana = await signUp();
  const medicine = await create(ana.token, "2026-11-20");
  const [first = "", ...rest] = daysFrom("2026-11-20", 12);
  await takeAt(ana.token, medicine.id, first, "09:00");
  await takeAt(ana.token, medicine.id, rest[0] ?? "", "09:00");
  await takeAt(ana.token, medicine.id, rest[1] ?? "", "09:00");
  for (const date of rest.slice(2)) await takeAt(ana.token, medicine.id, date, "08:10");

  const nine = await achievements(ana.token);
  expect(badgesOf(nine)).toEqual(["takenTotal10"]);
  expect(nine.progress.onTimeTotal).toEqual({
    current: 9,
    next: { badge: "onTimeTotal10", target: 10 },
  });

  clock.now = "2026-12-04T22:30:00.000Z";
  await takeAt(ana.token, medicine.id, first, "07:45");

  const ten = await achievements(ana.token);
  expect(ten.earned).toEqual([
    { badge: "takenTotal10", earnedAt: evening },
    { badge: "onTimeTotal10", earnedAt: "2026-12-04T22:30:00.000Z" },
  ]);
  expect(ten.progress.onTimeTotal).toEqual({
    current: 10,
    next: { badge: "onTimeTotal25", target: 25 },
  });
});

test("ACH-1: a badge stays earned when the dose behind it is undone", async () => {
  const ana = await signUp();
  const medicine = await create(ana.token, "2026-11-25");
  for (const date of daysFrom("2026-11-25", 10))
    await takeAt(ana.token, medicine.id, date, "08:00");
  expect(badgesOf(await achievements(ana.token))).toContain("onTimeTotal10");

  const last = await doseOn(ana.token, medicine.id, "2026-12-04");
  await json<DoseChanges>(
    await call(ana.token, "POST", "/doses/undo", {
      doses: [{ id: last.id, version: last.version }],
    }),
  );

  const after = await achievements(ana.token);
  expect(badgesOf(after)).toEqual([
    "onTimeTotal10",
    "onTimeStreak3",
    "onTimeStreak7",
    "takenTotal10",
  ]);
  expect(after.progress.onTimeTotal).toEqual({
    current: 9,
    next: { badge: "onTimeTotal25", target: 25 },
  });
});

test("ACH-2: seven days fully on time earn onTimeStreak3 and onTimeStreak7, and a missed day resets the streak", async () => {
  const ana = await signUp();
  const medicine = await create(ana.token, "2026-11-28");
  for (const date of daysFrom("2026-11-28", 7)) await takeAt(ana.token, medicine.id, date, "08:05");

  const week = await achievements(ana.token);
  expect(badgesOf(week)).toEqual(["onTimeStreak3", "onTimeStreak7"]);
  expect(week.progress.onTimeStreak).toEqual({
    current: 7,
    next: { badge: "onTimeStreak14", target: 14 },
  });

  clock.now = "2026-12-06T22:00:00.000Z";
  const missed = await achievements(ana.token);
  expect(badgesOf(missed)).toEqual(["onTimeStreak3", "onTimeStreak7"]);
  expect(missed.progress.onTimeStreak).toEqual({
    current: 0,
    next: { badge: "onTimeStreak14", target: 14 },
  });
});

test("ACH-3: twenty-five doses taken, late and as-needed ones included, earn takenTotal10 and takenTotal25", async () => {
  const ana = await signUp();
  const scheduled = await create(ana.token, "2026-11-20");
  const asNeeded = await create(ana.token, "2026-11-20", {
    id: crypto.randomUUID(),
    kind: "as_needed",
    startsOn: "2026-11-20",
  });
  const dates = daysFrom("2026-11-20", 15);
  for (const date of dates.slice(0, 10)) await takeAt(ana.token, scheduled.id, date, "10:00");
  for (const date of dates.slice(10)) await takeAt(ana.token, scheduled.id, date, "08:00");
  expect(badgesOf(await achievements(ana.token))).toEqual(["onTimeStreak3", "takenTotal10"]);

  for (let taken = 0; taken < 10; taken += 1) {
    await json<DoseChanges>(
      await call(ana.token, "POST", `/medicines/${asNeeded.id}/doses`, {
        id: crypto.randomUUID(),
        amount: 1,
      }),
      201,
    );
  }

  const body = await achievements(ana.token);
  expect(badgesOf(body)).toEqual(["onTimeStreak3", "takenTotal10", "takenTotal25"]);
  expect(body.progress).toEqual({
    onTimeTotal: { current: 5, next: { badge: "onTimeTotal10", target: 10 } },
    onTimeStreak: { current: 5, next: { badge: "onTimeStreak7", target: 7 } },
    takenTotal: { current: 25, next: { badge: "takenTotal50", target: 50 } },
  });
});

test("ACH-4: the tenth dose taken from two sessions at once earns one onTimeTotal10", async () => {
  const ana = await signUp();
  const phone = await signIn();
  const medicine = await create(ana.token, "2026-11-25");
  for (const date of daysFrom("2026-11-25", 9)) await takeAt(ana.token, medicine.id, date, "08:00");
  clock.now = "2026-12-04T11:10:00.000Z";
  const tenth = await doseOn(ana.token, medicine.id, "2026-12-04");
  const take = (token: string) =>
    call(token, "POST", "/doses/take", { doses: [{ id: tenth.id, version: tenth.version }] });

  const statuses = (await Promise.all([take(ana.token), take(phone)])).map(({ status }) => status);

  expect(statuses).toContain(200);
  const earned = await server.achievements.earned(ana.accountId);
  expect(earned.filter(({ badge }) => badge === "onTimeTotal10")).toEqual([
    { badge: "onTimeTotal10", earnedAt: "2026-12-04T11:10:00.000Z" },
  ]);
  expect(await server.rowsIn("achievements")).toBe(earned.length);
});

test("ACH-4: awarding the same badge twice keeps one row with the first time it was earned", async () => {
  const ana = await signUp();
  const first = "2026-12-04T10:00:00.000Z";

  await Promise.all([
    server.achievements.award(ana.accountId, ["onTimeTotal10"], first),
    server.achievements.award(ana.accountId, ["onTimeTotal10"], first),
  ]);
  await server.achievements.award(ana.accountId, ["onTimeTotal10", "takenTotal10"], evening);

  expect(await server.achievements.earned(ana.accountId)).toEqual(
    expect.arrayContaining([
      { badge: "onTimeTotal10", earnedAt: first },
      { badge: "takenTotal10", earnedAt: evening },
    ]),
  );
  expect(await server.rowsIn("achievements")).toBe(2);
});

test("reading badges needs an account but no subscription", async () => {
  expect(await json(await call("", "GET", "/achievements"), 401)).toEqual({
    error: "not_signed_in",
  });

  server.store.subscribeEveryone = false;
  const ana = await signUp();
  expect(await achievements(ana.token)).toEqual({
    earned: [],
    progress: {
      onTimeTotal: { current: 0, next: { badge: "onTimeTotal10", target: 10 } },
      onTimeStreak: { current: 0, next: { badge: "onTimeStreak3", target: 3 } },
      takenTotal: { current: 0, next: { badge: "takenTotal10", target: 10 } },
    },
  });
});

test("ACC-6: deleting the account deletes its badges and keeps everyone else's", async () => {
  const ana = await signUp();
  const bia = await signUp("bia@example.com");
  await server.achievements.award(ana.accountId, ["onTimeTotal10", "takenTotal10"], evening);
  await server.achievements.award(bia.accountId, ["takenTotal10"], evening);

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
  expect(await server.rowsIn("achievements")).toBe(1);
  expect(badgesOf(await achievements(bia.token))).toEqual(["takenTotal10"]);
});
