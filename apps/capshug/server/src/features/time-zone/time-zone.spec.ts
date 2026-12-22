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

test("moving the same zone again changes nothing", async () => {
  const token = await signUp();
  const made = await create(token, saoPaulo, daily(["08:00"]));
  await moveTo(token, lisbon);
  const once = await server.doseRows(made.id);
  clock.now = "2026-12-04T10:05:00.000Z";
  await moveTo(token, lisbon);
  expect(await server.doseRows(made.id)).toEqual(once);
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

test.each([
  {
    from: saoPaulo,
    to: lisbon,
    time: "22:30",
    endsAt: "2026-12-05T03:00:00.000Z",
    at: "2026-12-05T01:00:00.000Z",
    due: "2026-12-05T01:30:00.000Z",
  },
  {
    from: "America/Los_Angeles",
    to: "America/New_York",
    time: "21:00",
    endsAt: "2026-12-05T08:00:00.000Z",
    at: "2026-12-05T03:00:00.000Z",
    due: "2026-12-05T05:00:00.000Z",
  },
])(
  "flying from $from to $to on a treatment's last evening keeps its last dose and reminder",
  async ({ from, to, time, endsAt, at, due }) => {
    const token = await signUp();
    const made = await create(token, from, daily([time], "2026-12-04"), endsAt);
    await register(token);
    clock.now = at;

    await moveTo(token, to);

    expect(await doses(made.id)).toEqual([`2026-12-04T${time} ${due.slice(0, 16)}Z pending`]);
    server.push.sent.length = 0;
    clock.now = due;
    await server.runJob(due);
    expect(server.push.sent).toHaveLength(1);
  },
);

test("a dose kept at its old time after the move goes away when the medicine is archived", async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  const token = await signUp();
  const made = await create(token, saoPaulo, daily(["08:00", "22:30"]));
  clock.now = "2026-12-05T01:00:00.000Z";
  await moveTo(token, lisbon);
  expect(await doses(made.id)).toContain("2026-12-04T22:30 2026-12-05T01:30Z pending");

  const archived = await call(token, "POST", `/medicines/${made.id}/archive`);

  expect(archived.status).toBe(200);
  expect(await doses(made.id)).not.toContain("2026-12-04T22:30 2026-12-05T01:30Z pending");
});

test("a dose kept at its old time after the move goes away when the medicine is paused", async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  const token = await signUp();
  const made = await create(token, saoPaulo, daily(["08:00", "22:30"]));
  clock.now = "2026-12-05T01:00:00.000Z";
  await moveTo(token, lisbon);

  const paused = await call(token, "POST", `/medicines/${made.id}/pause`, { until: null });

  expect(paused.status).toBe(200);
  expect(await doses(made.id)).not.toContain("2026-12-04T22:30 2026-12-05T01:30Z pending");
});

test("a dose kept at its old time after the move goes away when its schedule changes", async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  const token = await signUp();
  const schedule = daily(["08:00", "22:30"]);
  const made = await create(token, saoPaulo, schedule);
  clock.now = "2026-12-05T01:00:00.000Z";
  await moveTo(token, lisbon);

  const edited = await call(token, "PATCH", `/medicines/${made.id}`, {
    version: made.version,
    schedules: [{ ...schedule, times: [{ time: "09:00", amount: 1 }] }],
  });

  expect(edited.status).toBe(200);
  expect(await doses(made.id)).not.toContain("2026-12-04T22:30 2026-12-05T01:30Z pending");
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

test("signed out, the time zone can't be changed", async () => {
  const response = await server.fetch(`${testOrigin}/api/time-zone`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ timeZone: lisbon }),
  });
  expect(response.status).toBe(401);
});

test("daylight saving in New York: after moving there, 08:00 stays 08:00 on both sides of the change", async () => {
  clock.now = "2026-03-05T12:00:00.000Z";
  const token = await signUp();
  const made = await create(token, saoPaulo, daily(["08:00"], "2026-03-05"));
  clock.now = "2026-03-06T00:00:00.000Z";

  await moveTo(token, "America/New_York");

  expect((await doses(made.id)).filter((row) => row >= "2026-03-06")).toEqual([
    "2026-03-06T08:00 2026-03-06T13:00Z pending",
    "2026-03-07T08:00 2026-03-07T13:00Z pending",
    "2026-03-08T08:00 2026-03-08T12:00Z pending",
  ]);
});

test("daylight saving in São Paulo, when the clock skipped midnight: 08:00 stays 08:00 on both sides", async () => {
  clock.now = "2018-11-01T12:00:00.000Z";
  const token = await signUp();
  const made = await create(token, lisbon, daily(["08:00"], "2018-11-01"));
  clock.now = "2018-11-02T12:00:00.000Z";

  await moveTo(token, saoPaulo);

  expect((await doses(made.id)).filter((row) => row >= "2018-11-03")).toEqual([
    "2018-11-03T08:00 2018-11-03T11:00Z pending",
    "2018-11-04T08:00 2018-11-04T10:00Z pending",
    "2018-11-05T08:00 2018-11-05T10:00Z pending",
  ]);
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

test("a dose every 8 hours from 06:00 follows the new wall clock like fixed times", async () => {
  clock.now = "2026-12-03T10:00:00.000Z";
  const token = await signUp();
  const made = await create(token, saoPaulo, {
    id: crypto.randomUUID(),
    kind: "interval",
    startsOn: "2026-12-01",
    everyHours: 8,
    first: { time: "06:00", amount: 1 },
  });
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.runJob(clock.now);

  await moveTo(token, lisbon);

  expect((await doses(made.id)).filter((row) => row.startsWith("2026-12-05"))).toEqual([
    "2026-12-05T06:00 2026-12-05T06:00Z pending",
    "2026-12-05T14:00 2026-12-05T14:00Z pending",
    "2026-12-05T22:00 2026-12-05T22:00Z pending",
  ]);
});
