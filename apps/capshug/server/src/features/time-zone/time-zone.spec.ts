import {
  timeZoneHeader,
  type CreateMedicine,
  type Medicine,
  type PersonTimeZone,
  type RegisterDevice,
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

const saoPaulo = "America/Sao_Paulo";
const lisbon = "Europe/Lisbon";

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

function daily(times: string[], startsOn = "2026-12-01"): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

async function create(
  token: string,
  timeZone: string,
  schedule: ScheduleInput,
  courseEndsAt?: string,
) {
  const response = await server.fetch(`${testOrigin}/api/medicines`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      [timeZoneHeader]: timeZone,
    },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      name: "Losartana",
      form: "pill",
      schedules: [schedule],
      courseEndsAt,
    } satisfies CreateMedicine),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

async function moveTo(token: string, timeZone: string) {
  const response = await call(token, "PUT", "/time-zone", { timeZone } satisfies PersonTimeZone);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ timeZone });
}

async function today(token: string, date: string) {
  const response = await call(token, "GET", `/today?date=${date}`);
  expect(response.status).toBe(200);
  return (await response.json()) as Today;
}

async function doses(medicineId: string) {
  return (await server.doseRows(medicineId)).map(
    ({ localDue, dueAt, status }) => `${localDue} ${dueAt.slice(0, 16)}Z ${status}`,
  );
}

async function register(token: string) {
  const response = await call(token, "POST", "/devices", {
    id: crypto.randomUUID(),
    pushToken: "ExponentPushToken[traveller]",
    platform: "ios",
    language: "en",
    criticalAlertsEnabled: false,
  } satisfies RegisterDevice);
  expect(response.status).toBe(200);
}

function reminders() {
  return server.push.sent.flatMap(({ kind, data }) =>
    kind === "alert" && "dueAt" in data ? [`${data.kind} ${data.dueAt.slice(0, 16)}Z`] : [],
  );
}

test("SCH-15: from São Paulo to Lisbon, the next 08:00 dose is 08:00 Lisbon, and a dose whose new time already passed keeps its time", async () => {
  clock.now = "2026-12-03T10:00:00.000Z";
  const token = await signUp();
  const made = await create(token, saoPaulo, daily(["08:00", "20:00"]));
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.runJob(clock.now);
  const upcoming = async () =>
    (await server.doseRows(made.id))
      .filter(({ localDue }) => localDue >= "2026-12-04T08:00" && localDue < "2026-12-07")
      .map(({ id }) => id);
  const before = await upcoming();

  await moveTo(token, lisbon);

  expect(await server.people()).toEqual([{ isSelf: true, timeZone: lisbon }]);
  expect((await doses(made.id)).filter((row) => row >= "2026-12-04")).toEqual([
    "2026-12-04T08:00 2026-12-04T11:00Z pending",
    "2026-12-04T20:00 2026-12-04T20:00Z pending",
    "2026-12-05T08:00 2026-12-05T08:00Z pending",
    "2026-12-05T20:00 2026-12-05T20:00Z pending",
    "2026-12-06T08:00 2026-12-06T08:00Z pending",
    "2026-12-06T20:00 2026-12-06T20:00Z pending",
    "2026-12-07T08:00 2026-12-07T08:00Z pending",
    "2026-12-07T20:00 2026-12-07T20:00Z pending",
  ]);
  expect(await upcoming()).toEqual(before);
  expect((await today(token, "2026-12-05")).timeZone).toBe(lisbon);
  const listed = await call(token, "GET", "/medicines");
  const [medicine] = (await listed.json()) as Medicine[];
  expect(medicine?.nextDoseAt).toBe("2026-12-04T11:00:00.000Z");
});

test("east across midnight: a dose from yesterday's evening is still offered at its time, not dropped or doubled", async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  const token = await signUp();
  const made = await create(token, saoPaulo, daily(["08:00", "22:30"]));
  clock.now = "2026-12-05T01:00:00.000Z";

  await moveTo(token, lisbon);

  expect((await doses(made.id)).slice(1, 4)).toEqual([
    "2026-12-04T22:30 2026-12-05T01:30Z pending",
    "2026-12-05T08:00 2026-12-05T08:00Z pending",
    "2026-12-05T22:30 2026-12-05T22:30Z pending",
  ]);
});

test("a treatment keeps its last day in the new zone, going west and back", async () => {
  const token = await signUp();
  const evenings = daily(["08:00", "22:30"], "2026-12-04");
  const made = await create(token, saoPaulo, evenings, "2026-12-06T03:00:00.000Z");
  const days = async () => (await doses(made.id)).map((row) => row.slice(0, 16));
  const whole = ["2026-12-04T08:00", "2026-12-04T22:30", "2026-12-05T08:00", "2026-12-05T22:30"];
  expect(await days()).toEqual(whole);

  await moveTo(token, "America/Los_Angeles");
  expect(await days()).toEqual(whole);
  await moveTo(token, saoPaulo);
  expect(await days()).toEqual(whole);
});

test("west across midnight: a dose taken before leaving isn't offered again, and the next one moves to the new 08:00", async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  const token = await signUp();
  const made = await create(token, lisbon, daily(["08:00", "22:00"]));
  clock.now = "2026-12-04T22:05:00.000Z";
  const evening = (await today(token, "2026-12-04")).groups.flatMap((group) => group.doses);
  const taken = await call(token, "POST", "/doses/take", {
    doses: evening.map(({ id, version }) => ({ id, version })),
  });
  expect(taken.status).toBe(200);
  clock.now = "2026-12-05T00:30:00.000Z";

  await moveTo(token, saoPaulo);

  const day = await today(token, "2026-12-04");
  expect(day.groups.flatMap((group) => group.doses.map(({ localDue }) => localDue))).not.toContain(
    "2026-12-04T22:00",
  );
  expect(day.done.map(({ localDue, status }) => `${localDue} ${status}`)).toEqual([
    "2026-12-04T22:00 taken",
  ]);
  expect((await doses(made.id)).filter((row) => row.startsWith("2026-12-05"))).toEqual([
    "2026-12-05T08:00 2026-12-05T11:00Z pending",
    "2026-12-05T22:00 2026-12-06T01:00Z pending",
  ]);
});

test("a reminder due before the move is followed up once, and a moved dose is reminded once at its new time", async () => {
  const token = await signUp();
  await register(token);
  await create(token, saoPaulo, daily(["08:00", "20:00"]));
  clock.now = "2026-12-04T11:00:00.000Z";
  await server.runJob(clock.now);
  expect(reminders()).toEqual(["doses_due 2026-12-04T11:00Z"]);

  clock.now = "2026-12-04T11:10:00.000Z";
  await moveTo(token, lisbon);
  for (const at of [
    "2026-12-04T11:30:00.000Z",
    "2026-12-04T11:31:00.000Z",
    "2026-12-04T20:00:00.000Z",
    "2026-12-04T20:30:00.000Z",
    "2026-12-04T23:00:00.000Z",
    "2026-12-04T23:30:00.000Z",
  ]) {
    clock.now = at;
    await server.runJob(at);
  }

  expect(reminders()).toEqual([
    "doses_due 2026-12-04T11:00Z",
    "doses_follow_up 2026-12-04T11:00Z",
    "doses_due 2026-12-04T20:00Z",
    "doses_follow_up 2026-12-04T20:00Z",
  ]);
});

test("a zone that isn't a real time zone is refused and changes nothing", async () => {
  const token = await signUp();
  const made = await create(token, saoPaulo, daily(["08:00"]));
  const before = await server.doseRows(made.id);
  for (const timeZone of ["Mars/Olympus_Mons", "", "UTC+3; drop table people"]) {
    const response = await call(token, "PUT", "/time-zone", { timeZone });
    expect(response.status).toBe(400);
  }
  expect(await server.people()).toEqual([{ isSelf: true, timeZone: saoPaulo }]);
  expect(await server.doseRows(made.id)).toEqual(before);
});

test("a dose every 8 hours after the last one keeps its instant; only its local time is told in the new zone", async () => {
  clock.now = "2026-12-04T11:00:00.000Z";
  const token = await signUp();
  const made = await create(token, saoPaulo, {
    id: crypto.randomUUID(),
    kind: "after_last",
    startsOn: "2026-12-04",
    everyHours: 8,
    first: { time: "09:00", amount: 1 },
  });
  clock.now = "2026-12-04T12:00:00.000Z";
  const [first] = (await today(token, "2026-12-04")).groups.flatMap((group) => group.doses);
  const taken = await call(token, "POST", "/doses/take", {
    doses: [{ id: first?.id, version: first?.version }],
  });
  expect(taken.status).toBe(200);
  clock.now = "2026-12-04T13:00:00.000Z";

  await moveTo(token, lisbon);

  expect((await doses(made.id)).slice(1)).toEqual(["2026-12-04T20:00 2026-12-04T20:00Z pending"]);
});
