import {
  timeZoneHeader,
  type CreateMedicine,
  type Dose,
  type History,
  type Medicine,
  type RegisterDevice,
  type RhythmMonth,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const nineOnTheFirst = "2026-12-01T12:00:00.000Z";
const clock = { now: "2026-11-01T10:00:00.000Z" };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = "2026-11-01T10:00:00.000Z";
  await server.reset();
});

async function signUp(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  const { user } = (await response.clone().json()) as { user: { id: string } };
  return { token: response.headers.get("set-auth-token") ?? "", accountId: user.id };
}

function call(
  token: string,
  method: string,
  path: string,
  body?: unknown,
  language: RegisterDevice["language"] = "en",
) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "accept-language": language,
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

function datesFrom(first: string, last: string) {
  const dates: string[] = [];
  for (let date = first; date <= last;) {
    dates.push(date);
    date = new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  }
  return dates;
}

async function losartana(token: string, startsOn: string) {
  clock.now = `${startsOn}T10:00:00.000Z`;
  return json<Medicine>(
    await call(token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      name: "Losartana",
      form: "pill",
      schedules: [
        {
          id: crypto.randomUUID(),
          kind: "times",
          startsOn,
          times: [{ time: "08:00", amount: 1 }],
          every: 1,
          unit: "day",
        },
      ],
    } satisfies CreateMedicine),
    201,
  );
}

async function register(token: string, language: RegisterDevice["language"] = "en") {
  const pushToken = `ExponentPushToken[${crypto.randomUUID()}]`;
  await json(
    await call(token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken,
      platform: "ios",
      language,
      criticalAlertsEnabled: false,
    } satisfies RegisterDevice),
  );
  return pushToken;
}

async function liveThrough(
  token: string,
  medicineId: string,
  dates: readonly string[],
  missed: ReadonlySet<string> = new Set(),
) {
  for (const date of dates) {
    clock.now = `${date}T11:30:00.000Z`;
    await server.runJob();
    const day = await json<History>(await call(token, "GET", `/history?date=${date}`));
    const doses: Dose[] = day.doses.filter((dose) => dose.medicineId === medicineId);
    if (missed.has(date) || doses.length === 0) continue;
    await json(
      await call(token, "POST", "/doses/take", {
        doses: doses.map(({ id, version }) => ({ id, version })),
        takenAt: `${date}T08:05:00-03:00`,
      }),
    );
  }
}

function monthPushes() {
  return server.push.sent.flatMap((message) =>
    message.kind === "alert" && message.data.kind === "rhythm_month"
      ? [{ to: message.token, title: message.title, data: message.data }]
      : [],
  );
}

function readMonth(token: string, month: string, language: RegisterDevice["language"] = "en") {
  return call(token, "GET", `/rhythm/months/${month}`, undefined, language);
}

async function novemberLived() {
  const ana = await signUp();
  const medicine = await losartana(ana.token, "2026-11-01");
  await liveThrough(
    ana.token,
    medicine.id,
    datesFrom("2026-11-01", "2026-11-30"),
    new Set(["2026-11-10"]),
  );
  return ana;
}

test("RHY-5: the run on the 1st at 9:00 local sends one summary push for last month, and none again on a later run", async () => {
  const ana = await novemberLived();
  const phone = await register(ana.token);
  const tablet = await register(ana.token, "pt-BR");

  await server.runJob("2026-12-01T11:55:00.000Z");
  expect(monthPushes()).toEqual([]);

  await server.runJob(nineOnTheFirst);
  await server.runJob("2026-12-01T12:01:00.000Z");
  await server.runJob("2026-12-01T13:00:00.000Z");

  expect(monthPushes()).toEqual([
    {
      to: phone,
      title: "Your November in doses",
      data: { kind: "rhythm_month", month: "2026-11" },
    },
    {
      to: tablet,
      title: "Seu novembro em doses",
      data: { kind: "rhythm_month", month: "2026-11" },
    },
  ]);
  clock.now = "2026-12-01T12:05:00.000Z";
  const month = await json<RhythmMonth>(await readMonth(ana.token, "2026-11"));
  expect(month).toMatchObject({
    month: "2026-11",
    due: 30,
    onTime: 29,
    onTimePercent: 97,
    bestStreak: 20,
    difference: null,
    sentences: null,
  });
  expect(month.badges).toEqual(expect.arrayContaining(["takenTotal10", "takenTotal25"]));
  expect(month.facts.map(({ kind }) => kind)).not.toContain("longestStreak");
  expect(month.facts.length).toBeLessThanOrEqual(2);
});

test("RHY-5: a run that comes late on the 1st still sends the summary", async () => {
  const ana = await novemberLived();
  const phone = await register(ana.token);

  await server.runJob("2026-12-01T20:00:00.000Z");

  expect(monthPushes()).toEqual([
    {
      to: phone,
      title: "Your November in doses",
      data: { kind: "rhythm_month", month: "2026-11" },
    },
  ]);
});

test("RHY-5: the difference compares with the month before once it had 10 doses due", async () => {
  const ana = await signUp();
  const medicine = await losartana(ana.token, "2026-10-01");
  const october = datesFrom("2026-10-01", "2026-10-31");
  await liveThrough(ana.token, medicine.id, october, new Set(october.slice(0, 16)));
  await liveThrough(ana.token, medicine.id, datesFrom("2026-11-01", "2026-11-30"));
  await register(ana.token);

  await server.runJob(nineOnTheFirst);

  clock.now = nineOnTheFirst;
  const month = await json<RhythmMonth>(await readMonth(ana.token, "2026-11"));
  expect(month).toMatchObject({ due: 30, onTime: 30, onTimePercent: 100, difference: 52 });
});

test("RHY-5: a month with 9 doses due gets no summary", async () => {
  const ana = await signUp();
  const medicine = await losartana(ana.token, "2026-11-22");
  await liveThrough(ana.token, medicine.id, datesFrom("2026-11-22", "2026-11-30"));
  await register(ana.token);

  await server.runJob(nineOnTheFirst);

  expect(monthPushes()).toEqual([]);
  clock.now = nineOnTheFirst;
  expect(await json(await readMonth(ana.token, "2026-11"), 404)).toEqual({
    error: "month_not_found",
  });
});

test("RHY-5: nothing is sent once the plan has ended", async () => {
  server.store.subscribeEveryone = false;
  const ana = await signUp();
  server.store.subscribe(ana.accountId, "2026-11-28T00:00:00.000Z");
  const medicine = await losartana(ana.token, "2026-11-01");
  await liveThrough(ana.token, medicine.id, datesFrom("2026-11-01", "2026-11-25"));
  await register(ana.token);
  server.store.subscribers.delete(ana.accountId);

  await server.runJob(nineOnTheFirst);

  expect(monthPushes()).toEqual([]);
  expect(await server.rowsIn("rhythm_months")).toBe(0);
});

test("RHY-5: with Progress notifications off, no summary is made or sent", async () => {
  const ana = await novemberLived();
  await register(ana.token);
  expect(
    await json(
      await call(ana.token, "PATCH", "/reminders/preferences", { progressNotifications: false }),
    ),
  ).toEqual({ lowStockAlerts: true, progressNotifications: false });

  await server.runJob(nineOnTheFirst);

  expect(monthPushes()).toEqual([]);
  expect(await server.rowsIn("rhythm_months")).toBe(0);
});

test("RHY-5: the month's sentences are written once per language, outside the monthly AI limit", async () => {
  const ana = await novemberLived();
  await register(ana.token);
  await server.runJob(nineOnTheFirst);
  clock.now = nineOnTheFirst;
  const { facts } = await json<RhythmMonth>(await readMonth(ana.token, "2026-11"));
  expect(facts.length).toBeGreaterThan(0);
  server.limitAiTo(0);
  const sentences = facts.map((_, index) => `Sentence ${index === 0 ? "one" : "two"}.`);
  server.ai.answer({ sentences });

  const write = () =>
    call(ana.token, "POST", "/rhythm/months/2026-11/sentences", { sentences: null }, "pt-BR");
  const written = await json<RhythmMonth>(await write());
  const again = await json<RhythmMonth>(await write());

  expect(written.sentences).toEqual(sentences);
  expect(again.sentences).toEqual(sentences);
  expect(server.ai.requests).toHaveLength(1);
  expect(server.ai.requests[0]?.prompt).toContain("Write in Brazilian Portuguese.");
  expect((await json<RhythmMonth>(await readMonth(ana.token, "2026-11"))).sentences).toBeNull();
});
