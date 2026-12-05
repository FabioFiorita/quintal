import {
  timeZoneHeader,
  type Achievements,
  type CreateMedicine,
  type Dose,
  type DoseChanges,
  type History,
  type Medicine,
  type ScheduleInput,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const today = "2026-12-04";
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

function daily(startsOn: string, times = ["08:00"]): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

function daysFrom(from: string, count: number) {
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.parse(`${from}T12:00:00Z`) + index * 86_400_000).toISOString().slice(0, 10),
  );
}

const planAheadStep = 4;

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
  const visits = daysFrom(startsOn, 15).filter(
    (day, index) => index % planAheadStep === 0 && day <= saved.slice(0, 10),
  );
  for (const date of visits) {
    clock.now = `${date}T10:00:00.000Z`;
    await json(await call(token, "GET", `/today?date=${date}`));
  }
  clock.now = saved;
  return made;
}

async function dosesOn(token: string, medicineId: string, date: string) {
  const day = await json<History>(await call(token, "GET", `/history?date=${date}`));
  return day.doses.filter((found) => found.medicineId === medicineId);
}

async function takeAt(token: string, medicineId: string, date: string, ...times: string[]) {
  const doses = await dosesOn(token, medicineId, date);
  expect(doses).toHaveLength(times.length);
  for (const [index, dose] of doses.entries()) {
    await json<DoseChanges>(
      await call(token, "PATCH", `/doses/${dose.id}`, {
        version: dose.version,
        status: "taken",
        takenAt: `${date}T${times[index]}:00-03:00`,
      }),
    );
  }
}

function fiveMinutesApart(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const minutes = 8 * 60 + index * 5;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });
}

function takeTogetherRaw(token: string, doses: Dose[], time?: string) {
  return call(token, "POST", "/doses/take", {
    doses: doses.map(({ id, version }) => ({ id, version })),
    ...(time === undefined ? {} : { takenAt: `${today}T${time}:00-03:00` }),
  });
}

async function takeTogether(token: string, doses: Dose[], time?: string) {
  return json<DoseChanges>(await takeTogetherRaw(token, doses, time));
}

async function achievements(token: string) {
  return json<Achievements>(await call(token, "GET", "/achievements"));
}

function badgesOf({ earned }: Achievements) {
  return earned.map(({ badge }) => badge);
}

test("ACH-1: ten doses on time earn onTimeTotal10, and late doses don't count toward it", async () => {
  const ana = await signUp();
  const medicine = await create(ana.token, today, daily(today, fiveMinutesApart(12)));
  const doses = await dosesOn(ana.token, medicine.id, today);
  await takeTogether(ana.token, doses.slice(0, 3), "09:30");
  await takeTogether(ana.token, doses.slice(3), "08:40");

  const nine = await achievements(ana.token);
  expect(badgesOf(nine)).toEqual(["takenTotal10"]);
  expect(nine.progress.onTimeTotal).toEqual({
    current: 9,
    next: { badge: "onTimeTotal10", target: 10 },
  });

  clock.now = "2026-12-04T22:30:00.000Z";
  const [first] = await dosesOn(ana.token, medicine.id, today);
  await json<DoseChanges>(
    await call(ana.token, "PATCH", `/doses/${first?.id}`, {
      version: first?.version,
      takenAt: `${today}T08:20:00-03:00`,
    }),
  );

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
  const medicine = await create(ana.token, today, daily(today, fiveMinutesApart(10)));
  const taken = await takeTogether(
    ana.token,
    await dosesOn(ana.token, medicine.id, today),
    "08:30",
  );
  expect(badgesOf(await achievements(ana.token))).toEqual(["onTimeTotal10", "takenTotal10"]);

  const last = taken.doses.at(-1);
  await json<DoseChanges>(
    await call(ana.token, "POST", "/doses/undo", {
      doses: [{ id: last?.id, version: last?.version }],
    }),
  );

  const after = await achievements(ana.token);
  expect(badgesOf(after)).toEqual(["onTimeTotal10", "takenTotal10"]);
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
  const scheduled = await create(ana.token, today, daily(today, fiveMinutesApart(23)));
  const asNeeded = await create(ana.token, today, {
    id: crypto.randomUUID(),
    kind: "as_needed",
    startsOn: today,
  });
  await takeTogether(ana.token, await dosesOn(ana.token, scheduled.id, today));
  expect(badgesOf(await achievements(ana.token))).toEqual(["takenTotal10"]);

  for (let taken = 0; taken < 2; taken += 1) {
    await json<DoseChanges>(
      await call(ana.token, "POST", `/medicines/${asNeeded.id}/doses`, {
        id: crypto.randomUUID(),
        amount: 1,
      }),
      201,
    );
  }

  const body = await achievements(ana.token);
  expect(badgesOf(body)).toEqual(["takenTotal10", "takenTotal25"]);
  expect(body.progress).toEqual({
    onTimeTotal: { current: 0, next: { badge: "onTimeTotal10", target: 10 } },
    onTimeStreak: { current: 0, next: { badge: "onTimeStreak3", target: 3 } },
    takenTotal: { current: 25, next: { badge: "takenTotal50", target: 50 } },
  });
});

test("ACH-4: the tenth dose taken from two sessions at once earns one onTimeTotal10", async () => {
  const ana = await signUp();
  const phone = await signIn();
  clock.now = "2026-12-04T11:50:00.000Z";
  const medicine = await create(ana.token, today, daily(today, fiveMinutesApart(10)));
  const doses = await dosesOn(ana.token, medicine.id, today);
  await takeTogether(ana.token, doses.slice(0, 9), "08:30");
  const tenth = doses.slice(9);

  const statuses = await Promise.all(
    [ana.token, phone].map(async (token) => (await takeTogetherRaw(token, tenth)).status),
  );

  expect(statuses).toContain(200);
  const earned = await server.achievements.earned(ana.accountId);
  expect(earned.filter(({ badge }) => badge === "onTimeTotal10")).toEqual([
    { badge: "onTimeTotal10", earnedAt: "2026-12-04T11:50:00.000Z" },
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

test("reading badges needs an account, and still works after the subscription lapses", async () => {
  expect(await json(await call("", "GET", "/achievements"), 401)).toEqual({
    error: "not_signed_in",
  });

  server.store.subscribeEveryone = false;
  const ana = await signUp();
  server.store.subscribe(ana.accountId, "2026-12-04T22:10:00.000Z");
  const medicine = await create(ana.token, today, daily(today, fiveMinutesApart(10)));
  await takeTogether(ana.token, await dosesOn(ana.token, medicine.id, today), "08:30");
  server.store.subscribers.delete(ana.accountId);
  clock.now = "2026-12-04T22:20:00.000Z";

  const lapsed = await achievements(ana.token);
  expect(badgesOf(lapsed)).toEqual(["onTimeTotal10", "takenTotal10"]);
  expect(lapsed.progress.takenTotal.current).toBe(10);
  const [dose] = await dosesOn(ana.token, medicine.id, today);
  expect(
    await json(
      await call(ana.token, "POST", "/doses/undo", {
        doses: [{ id: dose?.id, version: dose?.version }],
      }),
      402,
    ),
  ).toEqual({ error: "subscription_required" });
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
