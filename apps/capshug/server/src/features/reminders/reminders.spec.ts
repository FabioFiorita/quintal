import {
  timeZoneHeader,
  type CreateMedicine,
  type Device,
  type DoseChanges,
  type Medicine,
  type Person,
  type RegisterDevice,
  type ReminderPreferences,
  type ScheduleInput,
  type Today,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createPostHogServerErrorReporting } from "@quintal/integrations/server/posthog";
import { createTestApp, testOrigin } from "../../../testing.ts";
import { expoPush } from "../../integrations/push/expo.ts";
import { fakeExpoApi } from "../../integrations/push/testing.ts";
import { noticesPerRun } from "./job.ts";

const start = "2026-12-04T10:00:00.000Z";
const clock = { now: start };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
afterEach(() => {
  vi.useRealTimers();
});

beforeEach(async () => {
  clock.now = start;
  await server.reset();
});

const saoPaulo = "America/Sao_Paulo";
const eightAm = "2026-12-04T11:00:00.000Z";

function minutesAfter(instant: string, minutes: number) {
  return new Date(Date.parse(instant) + minutes * 60_000).toISOString();
}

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

function daily(times: string[]): Extract<ScheduleInput, { kind: "times" }> {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn: "2026-12-01",
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

async function create(token: string, name: string, overrides: Partial<CreateMedicine> = {}) {
  const response = await server.fetch(`${testOrigin}/api/medicines`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      [timeZoneHeader]: saoPaulo,
    },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      name,
      form: "pill",
      schedules: [daily(["08:00"])],
      ...overrides,
    } satisfies CreateMedicine),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

let tokens = 0;

async function register(token: string, overrides: Partial<RegisterDevice> = {}) {
  tokens += 1;
  const response = await call(token, "POST", "/devices", {
    id: crypto.randomUUID(),
    pushToken: `ExponentPushToken[device-${tokens}]`,
    platform: "ios",
    language: "en",
    criticalAlertsEnabled: false,
    ...overrides,
  } satisfies RegisterDevice);
  expect(response.status).toBe(200);
  const device = (await response.json()) as Device;
  return { ...device, pushToken: overrides.pushToken ?? `ExponentPushToken[device-${tokens}]` };
}

async function devices(token: string) {
  const response = await call(token, "GET", "/devices");
  expect(response.status).toBe(200);
  return (await response.json()) as Device[];
}

async function today(token: string) {
  const response = await call(token, "GET", "/today?date=2026-12-04");
  expect(response.status).toBe(200);
  return (await response.json()) as Today;
}

async function dueDoses(token: string) {
  return (await today(token)).groups.flatMap(({ doses }) => doses);
}

async function take(token: string, names: Medicine[]) {
  const ids = new Set(names.map(({ id }) => id));
  const doses = (await dueDoses(token)).filter(({ medicineId }) => ids.has(medicineId));
  const response = await call(token, "POST", "/doses/take", {
    doses: doses.map(({ id, version }) => ({ id, version })),
  });
  expect(response.status).toBe(200);
  await server.flushBackground();
  return (await response.json()) as DoseChanges;
}

async function snooze(token: string, minutes: number) {
  const doses = await dueDoses(token);
  const response = await call(token, "POST", "/doses/snooze", {
    doses: doses.map(({ id, version }) => ({ id, version })),
    minutes,
  });
  expect(response.status).toBe(200);
  return (await response.json()) as DoseChanges;
}

async function runAt(instant: string) {
  clock.now = instant;
  await server.runJob(instant);
}

function sent() {
  const messages = [...server.push.sent];
  server.push.sent.length = 0;
  return messages.map((message) =>
    message.kind === "silent"
      ? { to: message.token, silent: message.data }
      : {
          to: message.token,
          title: message.title,
          body: message.body,
          level: message.level,
          kind: message.data.kind,
        },
  );
}

describe("REM-1 and REM-2: devices and reminders from the server", () => {
  test("a dose due now sends one push to each registered device and records each delivery", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    const phone = await register(ana.token);
    const tablet = await register(ana.token, { platform: "ios", language: "pt-BR" });
    expect((await devices(ana.token)).map(({ id }) => id)).toEqual([phone.id, tablet.id]);

    await runAt(minutesAfter(eightAm, -1));
    expect(sent()).toEqual([]);

    await runAt(eightAm);
    expect(sent()).toEqual([
      {
        to: phone.pushToken,
        title: "It's time to take Losartana",
        body: "Take 1 pill of Losartana.",
        level: "time-sensitive",
        kind: "doses_due",
      },
      {
        to: tablet.pushToken,
        title: "Está na hora de tomar Losartana",
        body: "Tomar 1 comprimido de Losartana.",
        level: "time-sensitive",
        kind: "doses_due",
      },
    ]);
    expect(await server.rowsIn("deliveries")).toBe(2);
  });

  test("a cream's reminder asks to use it, in both languages, with Mark as used, and a reminder with a pill too asks to take them", async () => {
    const ana = await signUp();
    await create(ana.token, "Hidratante", { form: "cream" });
    const phone = await register(ana.token, { reminderVerbs: ["take", "use"] });
    const tablet = await register(ana.token, { language: "pt-BR", reminderVerbs: ["take", "use"] });
    const titles = () =>
      server.push.sent
        .splice(0)
        .map((message) =>
          message.kind === "silent" ? null : [message.token, message.title, message.category],
        );

    await runAt(eightAm);
    expect(titles()).toEqual([
      [phone.pushToken, "It's time to use Hidratante", "dose_use"],
      [tablet.pushToken, "Está na hora de usar Hidratante", "dose_use"],
    ]);
    await runAt(minutesAfter(eightAm, 30));
    expect(titles()).toEqual([
      [phone.pushToken, "Have you used Hidratante?", "dose_use"],
      [tablet.pushToken, "Você já usou Hidratante?", "dose_use"],
    ]);

    await create(ana.token, "Losartana");
    await runAt("2026-12-05T11:00:00.000Z");
    expect(titles()).toEqual([
      [phone.pushToken, "It's time to take your medicines", "dose"],
      [tablet.pushToken, "Está na hora de tomar seus remédios", "dose"],
    ]);
  });

  test("each reminder says what to take, how much and in what form, with the form's own verb, and its follow-up says when it was due", async () => {
    const ana = await signUp();
    const at = (time: string, amount: number): ScheduleInput => ({
      id: crypto.randomUUID(),
      kind: "times",
      startsOn: "2026-12-01",
      times: [{ time, amount }],
      every: 1,
      unit: "day",
    });
    await create(ana.token, "Amoxicilina", { form: "capsule", schedules: [at("08:00", 1)] });
    await create(ana.token, "Colírio", { form: "drops", schedules: [at("09:00", 2)] });
    await create(ana.token, "Nicotinell", { form: "patch", schedules: [at("10:00", 1)] });
    await create(ana.token, "Lantus", {
      form: "injection",
      unit: "iu",
      schedules: [at("11:00", 10)],
    });
    const verbs: RegisterDevice["reminderVerbs"] = ["take", "use", "apply", "inject"];
    await register(ana.token, { reminderVerbs: verbs });
    await register(ana.token, { language: "pt-BR", reminderVerbs: verbs });
    const words = (kind: string) =>
      server.push.sent
        .splice(0)
        .flatMap((message) =>
          message.kind === "alert" && message.data.kind === kind
            ? [[message.title, message.body]]
            : [],
        );

    await runAt(eightAm);
    expect(words("doses_due")).toEqual([
      ["It's time to take Amoxicilina", "Take 1 capsule of Amoxicilina."],
      ["Está na hora de tomar Amoxicilina", "Tomar 1 cápsula de Amoxicilina."],
    ]);
    await runAt(minutesAfter(eightAm, 30));
    expect(words("doses_follow_up")).toEqual([
      ["Have you taken Amoxicilina?", "1 capsule was due at 8:00 AM."],
      ["Você já tomou Amoxicilina?", "Era para tomar 1 cápsula às 8:00."],
    ]);
    const hours = [
      [
        ["It's time to use Colírio", "Use 2 drops of Colírio."],
        ["Está na hora de usar Colírio", "Usar 2 gotas de Colírio."],
      ],
      [
        ["It's time to apply Nicotinell", "Apply 1 patch of Nicotinell."],
        ["Está na hora de aplicar Nicotinell", "Aplicar 1 adesivo de Nicotinell."],
      ],
      [
        ["It's time to inject Lantus", "Inject 10 units of Lantus."],
        ["Está na hora de aplicar Lantus", "Aplicar 10 UI de Lantus."],
      ],
    ];
    for (const [index, expected] of hours.entries()) {
      await runAt(minutesAfter(eightAm, 60 * (index + 1)));
      expect(words("doses_due")).toEqual(expected);
    }
  });

  test("an app that registered only the take buttons gets a cream's reminder with them, so no reminder loses its buttons", async () => {
    const ana = await signUp();
    await create(ana.token, "Hidratante", { form: "cream" });
    const older = await register(ana.token);
    const newer = await register(ana.token, { reminderVerbs: ["take", "use"] });

    await runAt(eightAm);
    expect(
      server.push.sent.map((message) =>
        message.kind === "silent" ? null : [message.token, message.title, message.category],
      ),
    ).toEqual([
      [older.pushToken, "It's time to use Hidratante", "dose"],
      [newer.pushToken, "It's time to use Hidratante", "dose_use"],
    ]);
  });

  test("running the job again, one after the other or at once, sends nothing more", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    await register(ana.token);
    clock.now = eightAm;

    await Promise.all([server.runJob(eightAm), server.runJob(eightAm)]);
    await server.runJob(eightAm);

    expect(sent()).toHaveLength(1);
  });

  test("a token the push service rejects is turned off until the phone registers again", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    const kept = await register(ana.token);
    const gone = await register(ana.token);
    server.push.reject(gone.pushToken);

    await runAt(eightAm);
    expect(sent().map(({ to }) => to)).toEqual([kept.pushToken]);
    const [, disabled] = await devices(ana.token);
    expect(disabled).toMatchObject({ id: gone.id, disabledAt: eightAm });

    await runAt("2026-12-05T11:00:00.000Z");
    expect(sent().map(({ to }) => to)).toEqual([kept.pushToken]);

    server.push.rejected.clear();
    await register(ana.token, { id: gone.id, pushToken: gone.pushToken });
    expect((await devices(ana.token)).map(({ disabledAt }) => disabledAt)).toEqual([null, null]);
    await runAt("2026-12-06T11:00:00.000Z");
    expect(sent().map(({ to }) => to)).toEqual([kept.pushToken, gone.pushToken]);
  });

  test("a phone that signs in to another account takes its token along", async () => {
    const ana = await signUp();
    const bia = await signUp("bia@example.com");
    await create(ana.token, "Losartana");
    await create(bia.token, "Metformina");
    const phone = await register(ana.token);
    await register(bia.token, { pushToken: phone.pushToken });

    expect(await devices(ana.token)).toEqual([]);
    await runAt(eightAm);
    expect(sent()).toMatchObject([{ to: phone.pushToken, title: "It's time to take Metformina" }]);
  });

  test("refuses a token that isn't an Expo push token, and devices without an account", async () => {
    const ana = await signUp();
    const response = await call(ana.token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken: "not-a-token",
      platform: "ios",
      language: "en",
      criticalAlertsEnabled: false,
    });
    expect(response.status).toBe(400);
    expect((await call("", "GET", "/devices")).status).toBe(401);
  });
});

test("REM-3: three doses at 08:00 share one push that lists all three", async () => {
  const ana = await signUp();
  await create(ana.token, "Metformina");
  await create(ana.token, "Losartana");
  await create(ana.token, "Atorvastatina");
  const phone = await register(ana.token);
  await register(ana.token, { language: "pt-BR" });

  await runAt(eightAm);

  expect(sent()).toEqual([
    {
      to: phone.pushToken,
      title: "It's time to take your medicines",
      body: "1 pill of Atorvastatina\n1 pill of Losartana\n1 pill of Metformina",
      level: "time-sensitive",
      kind: "doses_due",
    },
    expect.objectContaining({
      title: "Está na hora de tomar seus remédios",
      body: "1 comprimido de Atorvastatina\n1 comprimido de Losartana\n1 comprimido de Metformina",
    }),
  ]);
});

test("REM-3 and REM-4: the last account on a full page gets every dose, then only those still open", async () => {
  const other = await signUp("other@example.com");
  const earlier = await create(other.token, "Earlier", { schedules: [daily(["07:59"])] });
  const earlierDoses = noticesPerRun - 2;
  await server.db
    .prepare(`
      WITH RECURSIVE copies(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM copies WHERE n < ?)
      INSERT INTO doses (id, medicine_id, schedule_id, series_id, local_due, due_at, amount,
        status, source, missed_after, next_notify_at, version, created_at, updated_at)
      SELECT id || n, medicine_id, schedule_id, series_id || n, local_due, due_at, amount,
        status, source, missed_after, next_notify_at, version, created_at, updated_at
      FROM doses, copies WHERE medicine_id = ? AND due_at = ?
    `)
    .bind(earlierDoses - 1, earlier.id, minutesAfter(eightAm, -1))
    .run();

  const { token } = await signUp();
  const taken = await create(token, "Ana");
  await create(token, "Bia");
  await create(token, "Cris");
  await create(token, "Dani");
  await register(token);
  await register(token, { language: "pt-BR" });

  async function expectGroup(kind: "doses_due" | "doses_follow_up", names: string[]) {
    const open = (await dueDoses(token)).map(({ id, version }) => ({ id, version }));
    expect(open).toHaveLength(names.length);
    expect(server.push.sent.splice(0)).toMatchObject(
      ["1 pill of", "1 comprimido de"].map((amount) => ({
        body: names.map((name) => `${amount} ${name}`).join("\n"),
        data: { kind, doses: expect.arrayContaining(open) },
      })),
    );
  }

  await runAt(eightAm);
  await expectGroup("doses_due", ["Ana", "Bia", "Cris", "Dani"]);
  await runAt(minutesAfter(eightAm, 1));
  expect(sent()).toEqual([]);

  clock.now = minutesAfter(eightAm, 10);
  await take(token, [taken]);
  sent();
  await runAt(minutesAfter(eightAm, 30));
  await expectGroup("doses_follow_up", ["Bia", "Cris", "Dani"]);
  await runAt(minutesAfter(eightAm, 31));
  expect(sent()).toEqual([]);
});

test("REM-1 and REM-4: a dose taken before its time gets no reminder and no follow-up", async () => {
  const ana = await signUp();
  const losartana = await create(ana.token, "Losartana");
  await register(ana.token);
  clock.now = minutesAfter(eightAm, -30);
  await take(ana.token, [losartana]);
  sent();

  await runAt(eightAm);
  await runAt(minutesAfter(eightAm, 30));
  await runAt(minutesAfter(eightAm, 60));
  expect(sent()).toEqual([]);
});

describe("REM-4: one follow-up 30 minutes later", () => {
  test("names only the doses from that time still not taken", async () => {
    const ana = await signUp();
    const losartana = await create(ana.token, "Losartana");
    await create(ana.token, "Metformina");
    await create(ana.token, "Atorvastatina");
    await register(ana.token);
    await runAt(eightAm);
    sent();

    clock.now = minutesAfter(eightAm, 10);
    await take(ana.token, [losartana]);
    sent();
    await runAt(minutesAfter(eightAm, 29));
    expect(sent()).toEqual([]);

    await runAt(minutesAfter(eightAm, 30));
    expect(sent()).toEqual([
      expect.objectContaining({
        title: "Have you taken your medicines?",
        body: "1 pill of Atorvastatina\n1 pill of Metformina",
        kind: "doses_follow_up",
      }),
    ]);
    await runAt(minutesAfter(eightAm, 31));
    expect(sent()).toEqual([]);
  });

  test("sends no follow-up once every dose is taken", async () => {
    const ana = await signUp();
    const losartana = await create(ana.token, "Losartana");
    const metformina = await create(ana.token, "Metformina");
    await register(ana.token);
    await runAt(eightAm);
    clock.now = minutesAfter(eightAm, 5);
    await take(ana.token, [losartana, metformina]);
    sent();

    await runAt(minutesAfter(eightAm, 30));
    expect(sent()).toEqual([]);
  });

  test("still goes out when the next dose came before the follow-up time", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    await create(ana.token, "Metformina", { schedules: [daily(["08:20"])] });
    await register(ana.token);
    await runAt(eightAm);
    await runAt(minutesAfter(eightAm, 20));
    expect(sent()).toHaveLength(2);

    await runAt(minutesAfter(eightAm, 30));
    expect(sent()).toMatchObject([{ title: "Have you taken Losartana?", kind: "doses_follow_up" }]);
  });

  test("comes back after Undo, as long as its time is still ahead", async () => {
    const ana = await signUp();
    const losartana = await create(ana.token, "Losartana");
    await register(ana.token);
    await runAt(eightAm);
    clock.now = minutesAfter(eightAm, 5);
    const { doses } = await take(ana.token, [losartana]);
    clock.now = minutesAfter(eightAm, 6);
    const undone = await call(ana.token, "POST", "/doses/undo", {
      doses: doses.map(({ id, version }) => ({ id, version })),
    });
    expect(undone.status).toBe(200);
    sent();

    await runAt(minutesAfter(eightAm, 30));
    expect(sent()).toMatchObject([{ title: "Have you taken Losartana?" }]);
  });

  test("is skipped when the next dose is less than 30 minutes away", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana", { schedules: [daily(["08:00", "08:50"])] });
    await register(ana.token);
    await runAt(eightAm);
    expect(sent()).toHaveLength(1);

    await runAt(minutesAfter(eightAm, 30));
    expect(sent()).toEqual([]);
    await runAt(minutesAfter(eightAm, 50));
    expect(sent()).toMatchObject([{ title: "It's time to take Losartana", kind: "doses_due" }]);
  });
});

describe("REM-5 and TOD-9: snooze", () => {
  test("snoozing 5 minutes brings the reminder back then, instead of the follow-up", async () => {
    const ana = await signUp();
    const losartana = await create(ana.token, "Losartana");
    await register(ana.token);
    await runAt(eightAm);
    sent();

    clock.now = minutesAfter(eightAm, 1);
    const snoozed = await snooze(ana.token, 5);
    const until = minutesAfter(eightAm, 6);
    expect(snoozed.doses).toMatchObject([{ snoozedUntil: until, version: 1 }]);
    const [row] = (await server.doseRows(losartana.id)).filter(({ dueAt }) => dueAt === eightAm);
    expect(row?.nextNotifyAt).toBe(until);

    await runAt(minutesAfter(until, -1));
    expect(sent()).toEqual([]);
    await runAt(until);
    expect(sent()).toMatchObject([{ title: "It's time to take Losartana", kind: "doses_due" }]);
    await runAt(minutesAfter(eightAm, 30));
    await runAt(minutesAfter(eightAm, 45));
    expect(sent()).toEqual([]);
  });

  test("PLT-14: a snooze sent late counts from when it was tapped, and one already past reminds at the next run", async () => {
    const ana = await signUp();
    const losartana = await create(ana.token, "Losartana");
    await register(ana.token);
    await runAt(eightAm);
    sent();
    const doses = await dueDoses(ana.token);
    const versions = doses.map(({ id, version }) => ({ id, version }));
    const snoozeAt = async (snoozedAt: string) => {
      const response = await call(ana.token, "POST", "/doses/snooze", {
        doses: versions,
        minutes: 15,
        snoozedAt,
      });
      expect(response.status).toBe(200);
      return (await response.json()) as DoseChanges;
    };

    clock.now = minutesAfter(eightAm, 10);
    const tapped = minutesAfter(eightAm, 2);
    const snoozed = await snoozeAt(tapped);
    expect(snoozed.doses).toMatchObject([{ snoozedUntil: minutesAfter(tapped, 15) }]);
    await runAt(minutesAfter(tapped, 15));
    expect(sent()).toMatchObject([{ title: "It's time to take Losartana", kind: "doses_due" }]);

    clock.now = minutesAfter(eightAm, 25);
    const ahead = await snoozeAt(minutesAfter(eightAm, 90));
    expect(ahead.doses).toMatchObject([{ snoozedUntil: minutesAfter(eightAm, 40) }]);

    clock.now = minutesAfter(eightAm, 70);
    const past = await snoozeAt(minutesAfter(eightAm, 41));
    const [row] = (await server.doseRows(losartana.id)).filter(({ dueAt }) => dueAt === eightAm);
    expect(past.doses).toMatchObject([{ snoozedUntil: minutesAfter(eightAm, 70) }]);
    expect(row?.nextNotifyAt).toBe(minutesAfter(eightAm, 70));
    await runAt(minutesAfter(eightAm, 71));
    expect(sent()).toMatchObject([{ title: "It's time to take Losartana", kind: "doses_due" }]);
  });

  test("a snoozed reminder still opens Mark as taken with the version it carries", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    clock.now = minutesAfter(eightAm, 1);
    const [dose] = (await snooze(ana.token, 5)).doses;
    const response = await call(ana.token, "POST", "/doses/take", {
      doses: [{ id: dose?.id, version: dose?.version }],
    });
    expect(response.status).toBe(200);
  });

  test("needs an active subscription", async () => {
    server.store.subscribeEveryone = false;
    const ana = await signUp();
    server.store.subscribe(ana.accountId, minutesAfter(eightAm, -30));
    await create(ana.token, "Losartana");
    server.store.subscribers.delete(ana.accountId);
    clock.now = minutesAfter(eightAm, 2);
    const [dose] = await dueDoses(ana.token);
    const response = await call(ana.token, "POST", "/doses/snooze", {
      doses: [{ id: dose?.id, version: dose?.version }],
      minutes: 5,
    });
    expect(response.status).toBe(402);
  });
});

test("REM-6 and TOD-13: taking a dose clears its reminder on every device with a silent push", async () => {
  const ana = await signUp();
  const losartana = await create(ana.token, "Losartana");
  const phone = await register(ana.token);
  const tablet = await register(ana.token);
  await runAt(eightAm);
  sent();

  clock.now = minutesAfter(eightAm, 3);
  const changes = await take(ana.token, [losartana]);

  const doseIds = changes.doses.map(({ id }) => id);
  expect(sent()).toEqual([
    { to: phone.pushToken, silent: { kind: "doses_resolved", doseIds } },
    { to: tablet.pushToken, silent: { kind: "doses_resolved", doseIds } },
  ]);
});

test.each(["take", "skip"])("%s registers reminder delivery as background work", async (action) => {
  const { token } = await signUp();
  await create(token, "Losartana");
  await register(token);
  clock.now = eightAm;
  const doses = (await dueDoses(token)).map(({ id, version }) => ({ id, version }));
  const delivery = Promise.withResolvers<void>();
  const pending: Promise<unknown>[] = [];
  const response = await server.fetchWith(
    {
      waitUntil: (work) => {
        pending.push(work);
      },
      push: {
        ...server.push.push,
        async send(messages) {
          await delivery.promise;
          return server.push.push.send(messages);
        },
      },
    },
    `${testOrigin}/api/doses/${action}`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ doses }),
    },
  );
  expect(response.status).toBe(200);
  expect(pending).toHaveLength(1);
  expect(sent()).toEqual([]);
  delivery.resolve();
  await Promise.all(pending);
  expect(sent()).toHaveLength(1);
});

test("REM-6: a push outage never fails taking a dose", async () => {
  const ana = await signUp();
  const losartana = await create(ana.token, "Losartana");
  await register(ana.token);
  server.push.unreachable = true;
  clock.now = eightAm;
  expect((await take(ana.token, [losartana])).doses).toMatchObject([{ status: "taken" }]);
});

describe("REM-7 and REM-8: the alert type sets the interruption level", () => {
  test("a Critical medicine is critical only on devices that allowed critical alerts", async () => {
    const ana = await signUp();
    await create(ana.token, "Insulina", { alert: "critical" });
    const allowed = await register(ana.token, { criticalAlertsEnabled: true });
    const notAllowed = await register(ana.token, { criticalAlertsEnabled: false });

    await runAt(eightAm);

    expect(sent().map(({ to, level }) => ({ to, level }))).toEqual([
      { to: allowed.pushToken, level: "critical" },
      { to: notAllowed.pushToken, level: "time-sensitive" },
    ]);
  });

  test("a Regular medicine is time-sensitive even where critical alerts are allowed", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana", { alert: "notification" });
    await register(ana.token, { criticalAlertsEnabled: true });

    await runAt(eightAm);

    expect(sent()).toMatchObject([{ level: "time-sensitive" }]);
  });
});

describe("REM-9: alarm mode", () => {
  test("an alarm dose a device covers gets no regular push; one no device covers does", async () => {
    const ana = await signUp();
    await create(ana.token, "Varfarina", {
      alert: "alarm",
      schedules: [daily(["08:00", "20:00"])],
    });
    const phone = await register(ana.token);
    const [covered] = await dueDoses(ana.token);
    const response = await call(ana.token, "PUT", `/devices/${phone.id}/alarms`, {
      doseIds: [covered?.id],
    });
    expect(response.status).toBe(204);

    await runAt(eightAm);
    expect(sent()).toEqual([]);

    await runAt("2026-12-04T23:00:00.000Z");
    expect(sent()).toMatchObject([
      { title: "It's time to take Varfarina", level: "time-sensitive" },
    ]);
  });

  describe("a change on another phone reaches the alarms a closed one holds", () => {
    async function ahead(token: string, medicine: Medicine) {
      const days = await Promise.all(
        ["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"].map(async (date) => {
          const response = await call(token, "GET", `/today?date=${date}`);
          expect(response.status).toBe(200);
          return (await response.json()) as Today;
        }),
      );
      return days
        .flatMap(({ groups }) => groups.flatMap(({ doses }) => doses))
        .filter(({ medicineId, dueAt }) => medicineId === medicine.id && dueAt > clock.now);
    }

    async function change(token: string, method: string, path: string, body?: unknown) {
      const response = await call(token, method, path, body);
      expect(response.ok).toBe(true);
      await server.flushBackground();
    }

    const silences = (doses: { id: string }[], ...phones: { pushToken: string }[]) =>
      phones.map(({ pushToken }) => ({
        to: pushToken,
        silent: { kind: "doses_resolved", doseIds: doses.map(({ id }) => id) },
      }));

    async function alarmOnTwoPhones(alert: "alarm" | "notification" = "alarm") {
      const { token } = await signUp();
      const medicine = await create(token, "Varfarina", {
        alert,
        schedules: [daily(["08:00", "20:00"])],
      });
      await create(token, "Losartana", { alert });
      const phones = [await register(token), await register(token)];
      const doses = await ahead(token, medicine);
      expect(doses.length).toBeGreaterThan(5);
      return { token, medicine, phones, doses, path: `/medicines/${medicine.id}` };
    }

    const endings = [
      ["pausing", "POST", "/pause", () => ({ until: null })],
      ["archiving", "POST", "/archive", () => undefined],
      ["deleting", "DELETE", "", () => undefined],
      [
        "moving off Alarm",
        "PATCH",
        "",
        ({ version }: Medicine) => ({ version, alert: "notification" }),
      ],
    ] as const;

    test.each(endings)(
      "%s: each phone gets one silent push naming the medicine's alarms ahead",
      async (_, method, action, body) => {
        const { token, medicine, phones, doses, path } = await alarmOnTwoPhones();

        await change(token, method, `${path}${action}`, body(medicine));

        expect(sent()).toEqual(silences(doses, ...phones));
      },
    );

    test("archiving a medicine without an alarm sends none", async () => {
      const { token, path } = await alarmOnTwoPhones("notification");

      await change(token, "POST", `${path}/archive`);

      expect(sent()).toEqual([]);
    });

    test("a new evening time leaves today's morning alarm alone", async () => {
      const { token, medicine, phones, doses, path } = await alarmOnTwoPhones();

      await change(token, "PATCH", path, {
        version: medicine.version,
        schedules: [{ ...daily(["08:00", "21:00"]), id: medicine.schedules[0]?.id }],
      });

      expect(doses[0]?.dueAt).toBe(eightAm);
      expect(sent()).toEqual(silences(doses.slice(1), ...phones));
    });

    test("a pause with an end and a treatment end name only the alarms they end", async () => {
      const { token, phones, doses, path } = await alarmOnTwoPhones();
      const tomorrowNoon = "2026-12-05T15:00:00.000Z";

      await change(token, "PUT", `${path}/course-end`, {
        courseEndsAt: tomorrowNoon,
        courseEndsAtStock: null,
      });
      expect(sent()).toEqual(
        silences(
          doses.filter(({ dueAt }) => dueAt > tomorrowNoon),
          ...phones,
        ),
      );

      await change(token, "POST", `${path}/pause`, { until: tomorrowNoon });
      expect(sent()).toEqual(
        silences(
          doses.filter(({ dueAt }) => dueAt < tomorrowNoon),
          ...phones,
        ),
      );
    });

    test("a change that leaves every alarm as it was, and resuming, send none", async () => {
      const { token, medicine, path } = await alarmOnTwoPhones();

      await change(token, "PATCH", path, { version: medicine.version, color: "green" });
      expect(sent()).toEqual([]);

      await change(token, "POST", `${path}/pause`, { until: null });
      sent();
      await change(token, "POST", `${path}/resume`);
      expect(sent()).toEqual([]);
    });
  });

  test("an alarm reported by a device whose token was rejected covers nothing", async () => {
    const ana = await signUp();
    await create(ana.token, "Varfarina", {
      alert: "alarm",
      schedules: [daily(["07:30", "08:00"])],
    });
    const gone = await register(ana.token);
    const kept = await register(ana.token);
    const eight = (await dueDoses(ana.token)).find(({ dueAt }) => dueAt === eightAm);
    await call(ana.token, "PUT", `/devices/${gone.id}/alarms`, { doseIds: [eight?.id] });
    server.push.reject(gone.pushToken);
    await runAt(minutesAfter(eightAm, -30));
    sent();

    await runAt(eightAm);
    expect(sent().map(({ to }) => to)).toEqual([kept.pushToken]);
  });

  test("a device reports only its own account's doses", async () => {
    const ana = await signUp();
    const bia = await signUp("bia@example.com");
    await create(ana.token, "Varfarina", { alert: "alarm" });
    const phone = await register(ana.token);
    const [anaDose] = await dueDoses(ana.token);
    const biaPhone = await register(bia.token);

    expect(
      (await call(bia.token, "PUT", `/devices/${phone.id}/alarms`, { doseIds: [anaDose?.id] }))
        .status,
    ).toBe(404);
    await call(bia.token, "PUT", `/devices/${biaPhone.id}/alarms`, { doseIds: [anaDose?.id] });
    expect(await server.rowsIn("alarm_coverage")).toBe(0);

    await runAt(eightAm);
    expect(sent().map(({ to }) => to)).toEqual([phone.pushToken]);
  });
});

describe("REM-12: low stock at 10:00 in the person's time zone", () => {
  const tenAm = "2026-12-04T13:00:00.000Z";

  test("5 days of stock sends one push at 10:00 local, once that day", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana", { stock: 5 });
    await create(ana.token, "Metformina", { stock: 30 });
    await register(ana.token);
    await register(ana.token, { language: "pt-BR" });
    await runAt(minutesAfter(eightAm, 31));
    sent();

    await runAt(minutesAfter(tenAm, -1));
    expect(sent()).toEqual([]);
    await runAt(tenAm);
    expect(sent()).toEqual([
      expect.objectContaining({ title: "Time to refill Losartana", body: null, kind: "low_stock" }),
      expect.objectContaining({ title: "Hora de comprar mais Losartana", kind: "low_stock" }),
    ]);
    await runAt(minutesAfter(tenAm, 1));
    await runAt(minutesAfter(tenAm, 30));
    expect(sent()).toEqual([]);

    await runAt(minutesAfter(tenAm, 1440));
    expect(sent().filter(({ kind }) => kind === "low_stock")).toHaveLength(2);
  });

  test("two low medicines share one push that names both", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana", { stock: 5 });
    await create(ana.token, "Metformina", { stock: 2, schedules: [daily(["21:00"])] });
    await register(ana.token);
    clock.now = minutesAfter(tenAm, 5);
    await runAt(clock.now);

    expect(sent().filter(({ kind }) => kind === "low_stock")).toEqual([
      expect.objectContaining({
        title: "Running low on medicines",
        body: "Losartana and Metformina",
      }),
    ]);
  });
});

test("REM-13: a course ending tomorrow sends one course_end push the day before", async () => {
  const ana = await signUp();
  await create(ana.token, "Amoxicilina", {
    schedules: [daily(["21:00"])],
    courseEndsAt: "2026-12-06T03:00:00.000Z",
  });
  await create(ana.token, "Losartana", { schedules: [daily(["21:00"])] });
  await register(ana.token);

  await runAt("2026-12-04T13:00:00.000Z");
  expect(sent()).toEqual([
    {
      to: expect.any(String),
      title: "Amoxicilina ends tomorrow",
      body: "Tomorrow is the last day of this course.",
      level: "time-sensitive",
      kind: "course_end",
    },
  ]);
  await runAt("2026-12-04T13:20:00.000Z");
  await runAt("2026-12-05T13:00:00.000Z");
  expect(sent().filter(({ kind }) => kind === "course_end")).toEqual([]);
});

describe("SET-3: the low-stock alert switch", () => {
  const tenAm = "2026-12-04T13:00:00.000Z";

  function switchLowStock(token: string, lowStockAlerts: boolean, timeZone?: string) {
    return server.fetch(`${testOrigin}/api/reminders/preferences`, {
      method: "PATCH",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        ...(timeZone === undefined ? {} : { [timeZoneHeader]: timeZone }),
      },
      body: JSON.stringify({ lowStockAlerts }),
    });
  }

  async function preferences(token: string) {
    const response = await call(token, "GET", "/reminders/preferences");
    expect(response.status).toBe(200);
    return (await response.json()) as ReminderPreferences;
  }

  test("switched off, the 10:00 pass sends no low-stock push but still the course_end one; switched on, it comes back the next day", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana", { stock: 5, schedules: [daily(["21:00"])] });
    await create(ana.token, "Amoxicilina", {
      schedules: [daily(["21:00"])],
      courseEndsAt: "2026-12-06T03:00:00.000Z",
    });
    await register(ana.token);
    expect(await preferences(ana.token)).toEqual({
      lowStockAlerts: true,
      progressNotifications: true,
    });

    const off = await switchLowStock(ana.token, false);
    expect(off.status).toBe(200);
    expect(await off.json()).toEqual({ lowStockAlerts: false, progressNotifications: true });
    expect(await preferences(ana.token)).toEqual({
      lowStockAlerts: false,
      progressNotifications: true,
    });

    await runAt(tenAm);
    expect(sent()).toEqual([
      expect.objectContaining({ title: "Amoxicilina ends tomorrow", kind: "course_end" }),
    ]);

    expect((await switchLowStock(ana.token, true)).status).toBe(200);
    await runAt(minutesAfter(tenAm, 1440));
    expect(sent().filter(({ kind }) => kind === "low_stock")).toEqual([
      expect.objectContaining({ title: "Time to refill Losartana" }),
    ]);
  });

  test("works before the first medicine, which then keeps the choice", async () => {
    const ana = await signUp();
    expect(await preferences(ana.token)).toEqual({
      lowStockAlerts: true,
      progressNotifications: true,
    });

    const withoutTimeZone = await switchLowStock(ana.token, false);
    expect(withoutTimeZone.status).toBe(400);
    expect(await withoutTimeZone.json()).toEqual({ error: "time_zone_required" });
    expect((await switchLowStock(ana.token, false, saoPaulo)).status).toBe(200);

    await create(ana.token, "Losartana", { stock: 5, schedules: [daily(["21:00"])] });
    await register(ana.token);
    expect(await server.people()).toEqual([{ isSelf: true, timeZone: saoPaulo }]);
    expect(await preferences(ana.token)).toEqual({
      lowStockAlerts: false,
      progressNotifications: true,
    });
    await runAt(tenAm);
    expect(sent()).toEqual([]);
  });

  test("a lapsed subscriber can still read and turn off the switch", async () => {
    server.store.subscribeEveryone = false;
    const ana = await signUp();

    expect(await preferences(ana.token)).toEqual({
      lowStockAlerts: true,
      progressNotifications: true,
    });
    const off = await switchLowStock(ana.token, false, saoPaulo);
    expect(off.status).toBe(200);
    expect(await off.json()).toEqual({ lowStockAlerts: false, progressNotifications: true });
  });

  test("refuses reading or changing the switch without an account", async () => {
    const read = await server.fetch(`${testOrigin}/api/reminders/preferences`);
    const change = await server.fetch(`${testOrigin}/api/reminders/preferences`, {
      method: "PATCH",
      headers: { "content-type": "application/json", [timeZoneHeader]: saoPaulo },
      body: JSON.stringify({ lowStockAlerts: false }),
    });
    expect(read.status).toBe(401);
    expect(change.status).toBe(401);
    expect(await change.json()).toEqual({ error: "not_signed_in" });
  });

  test("each account keeps its own switch", async () => {
    const ana = await signUp();
    const bia = await signUp("bia@example.com");
    await create(bia.token, "Losartana");
    await switchLowStock(ana.token, false, saoPaulo);
    expect(await preferences(bia.token)).toEqual({
      lowStockAlerts: true,
      progressNotifications: true,
    });
  });
});

test("REM-14: a paused medicine gets no reminders, and Mark as taken answers 409 medicine_paused", async () => {
  const ana = await signUp();
  const paused = await create(ana.token, "Losartana");
  await create(ana.token, "Metformina");
  await register(ana.token);
  await runAt(eightAm);
  sent();
  const [old] = (await dueDoses(ana.token)).filter(({ medicineId }) => medicineId === paused.id);

  clock.now = minutesAfter(eightAm, 5);
  const pausing = await call(ana.token, "POST", `/medicines/${paused.id}/pause`, { until: null });
  expect(pausing.status).toBe(200);
  const response = await call(ana.token, "POST", "/doses/take", {
    doses: [{ id: old?.id, version: old?.version }],
  });

  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({ error: "medicine_paused" });
  expect(await server.movementRows(paused.id)).toEqual([]);
  expect((await server.doseRows(paused.id)).map(({ status }) => status)).not.toContain("taken");
  await runAt(minutesAfter(eightAm, 30));
  expect(sent()).toMatchObject([{ title: "Have you taken Metformina?" }]);
  await runAt("2026-12-05T11:00:00.000Z");
  expect(sent()).toMatchObject([{ title: "It's time to take Metformina" }]);
});

test("REM-14: an old reminder of an archived or finished medicine answers 409 and records no dose", async () => {
  const ana = await signUp();
  const archived = await create(ana.token, "Losartana");
  const finished = await create(ana.token, "Amoxicilina");
  await register(ana.token);
  await runAt(eightAm);
  sent();
  const old = await dueDoses(ana.token);
  const doseOf = (medicine: Medicine) => old.find(({ medicineId }) => medicineId === medicine.id);

  clock.now = minutesAfter(eightAm, 2);
  expect((await call(ana.token, "POST", `/medicines/${archived.id}/archive`)).status).toBe(200);
  const courseEnd = await call(ana.token, "PUT", `/medicines/${finished.id}/course-end`, {
    courseEndsAt: minutesAfter(eightAm, 3),
    courseEndsAtStock: null,
  });
  expect(courseEnd.status).toBe(200);
  clock.now = minutesAfter(eightAm, 5);

  const answers = [];
  for (const medicine of [archived, finished]) {
    const dose = doseOf(medicine);
    const response = await call(ana.token, "POST", "/doses/take", {
      doses: [{ id: dose?.id, version: dose?.version }],
    });
    answers.push({ status: response.status, ...((await response.json()) as object) });
    expect((await server.doseRows(medicine.id)).map(({ status }) => status)).not.toContain("taken");
  }

  expect(answers).toEqual([
    { status: 409, error: "medicine_archived" },
    { status: 409, error: "medicine_finished" },
  ]);
  await runAt(minutesAfter(eightAm, 30));
  expect(sent()).toEqual([]);
});

describe("SUB-8 and SUB-12: reminders and the subscription", () => {
  const periodEnd = "2026-12-04T10:30:00.000Z";

  async function subscriberUntil(end: string) {
    server.store.subscribeEveryone = false;
    const ana = await signUp();
    server.store.subscribe(ana.accountId, end);
    await create(ana.token, "Losartana", { schedules: [daily(["08:00", "20:00"])] });
    const phone = await register(ana.token);
    return { ...ana, phone };
  }

  test("SUB-8: while RevenueCat is down, due reminders keep going after the period seems to end", async () => {
    await subscriberUntil(periodEnd);
    server.store.unreachable = true;

    await runAt(eightAm);

    expect(pushed()).toEqual([
      {
        title: "It's time to take Losartana",
        body: "Take 1 pill of Losartana.",
        category: "dose",
        kind: "doses_due",
      },
    ]);
  });

  function pushed() {
    return server.push.sent.splice(0).map((message) =>
      message.kind === "silent"
        ? { silent: message.data.kind }
        : {
            title: message.title,
            body: message.body,
            category: message.category,
            kind: message.data.kind,
          },
    );
  }

  test("SUB-12: once the plan ends, low-stock and course-end pushes stop while dose reminders go on", async () => {
    server.store.subscribeEveryone = false;
    const ana = await signUp();
    server.store.subscribe(ana.accountId, periodEnd);
    await create(ana.token, "Losartana", { stock: 5, schedules: [daily(["21:00"])] });
    await create(ana.token, "Amoxicilina", {
      schedules: [daily(["21:00"])],
      courseEndsAt: "2026-12-06T03:00:00.000Z",
    });
    await register(ana.token);
    server.store.subscribers.delete(ana.accountId);

    await runAt("2026-12-04T13:00:00.000Z");
    expect(pushed()).toEqual([]);
    await runAt("2026-12-05T00:00:00.000Z");
    expect(pushed().map(({ kind }) => kind)).toEqual(["doses_due"]);
  });

  test("SUB-12: after the plan ends, reminders come for 30 days with no buttons and the day they stop, then stop", async () => {
    const ana = await subscriberUntil(periodEnd);
    server.store.subscribers.delete(ana.accountId);
    const lastDays = (title: string, kind: string, what: string) => ({
      title,
      body: `${what}\nReminders stop on January 3.`,
      category: null,
      kind,
    });

    await runAt(eightAm);
    expect(pushed()).toEqual([
      lastDays("It's time to take Losartana", "doses_due", "Take 1 pill of Losartana."),
    ]);
    const taking = await call(ana.token, "POST", "/doses/take", {
      doses: (await dueDoses(ana.token)).map(({ id, version }) => ({ id, version })),
    });
    expect(taking.status).toBe(402);
    expect(await taking.json()).toEqual({ error: "subscription_required" });
    await runAt(minutesAfter(eightAm, 30));
    expect(pushed()).toEqual([
      lastDays("Have you taken Losartana?", "doses_follow_up", "1 pill was due at 8:00 AM."),
    ]);
    await runAt("2027-01-02T23:00:00.000Z");
    expect(pushed()).toContainEqual(
      lastDays("It's time to take Losartana", "doses_due", "Take 1 pill of Losartana."),
    );
    await runAt("2027-01-03T11:00:00.000Z");
    expect(pushed()).toEqual([]);
    await runAt("2027-01-03T23:00:00.000Z");
    expect(pushed()).toEqual([]);

    server.store.subscribe(ana.accountId, "2028-01-01T00:00:00.000Z");
    await runAt("2027-01-04T11:00:00.000Z");
    expect(pushed()).toContainEqual({
      title: "It's time to take Losartana",
      body: "Take 1 pill of Losartana.",
      category: "dose",
      kind: "doses_due",
    });
  });

  async function stopsOn(token: string) {
    const response = await call(token, "GET", "/today?date=2026-12-04");
    expect(response.status).toBe(200);
    const { remindersStopOn, remindersStopAt, remindersStopReason } =
      (await response.json()) as Today;
    return { on: remindersStopOn, at: remindersStopAt, reason: remindersStopReason };
  }

  test("SUB-12: Today names the day and moment reminders stop, and whether a plan ended or the account never had one", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(start) });
    const bia = await signUp("bia@example.com");
    await create(bia.token, "Losartana", { schedules: [daily(["08:00"])] });
    expect(await stopsOn(bia.token)).toEqual({ on: null, at: null, reason: null });
    server.store.subscribeEveryone = false;
    await server.forgetSubscription(bia.accountId);
    expect(await stopsOn(bia.token)).toEqual({
      on: "2027-01-03",
      at: "2027-01-03T10:00:00.000Z",
      reason: "never_subscribed",
    });
    clock.now = minutesAfter(start, 2);
    const refused = await call(bia.token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      name: "Metformina",
      form: "pill",
      schedules: [daily(["20:00"])],
    } satisfies CreateMedicine);
    expect(refused.status).toBe(402);
    expect(await stopsOn(bia.token)).toEqual({
      on: "2027-01-03",
      at: "2027-01-03T10:00:00.000Z",
      reason: "never_subscribed",
    });

    const ana = await subscriberUntil(periodEnd);
    expect(await stopsOn(ana.token)).toEqual({ on: null, at: null, reason: null });
    clock.now = eightAm;
    expect(await stopsOn(ana.token)).toEqual({
      on: "2027-01-03",
      at: "2027-01-03T10:30:00.000Z",
      reason: "plan_ended",
    });
  });

  test("SUB-12: an account that never had a plan gets reminders for 30 days from when it was created", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(start) });
    const ana = await signUp();
    await create(ana.token, "Losartana", { schedules: [daily(["08:00"])] });
    await register(ana.token, { language: "pt-BR" });
    server.store.subscribeEveryone = false;
    await server.forgetSubscription(ana.accountId);

    await runAt(eightAm);
    expect(pushed()).toEqual([
      {
        title: "Está na hora de tomar Losartana",
        body: "Tomar 1 comprimido de Losartana.\nOs lembretes param em 3 de janeiro.",
        category: null,
        kind: "doses_due",
      },
    ]);
    await runAt("2027-01-03T11:00:00.000Z");
    expect(pushed()).toEqual([]);
  });

  test("SUB-12: after the subscription lapses, paused, archived and finished medicines still get no reminders", async () => {
    server.store.subscribeEveryone = false;
    const ana = await signUp();
    server.store.subscribe(ana.accountId, periodEnd);
    await create(ana.token, "Losartana");
    const paused = await create(ana.token, "Metformina");
    const archived = await create(ana.token, "Dipirona");
    const finished = await create(ana.token, "Amoxicilina");
    expect(
      (await call(ana.token, "POST", `/medicines/${paused.id}/pause`, { until: null })).status,
    ).toBe(200);
    expect((await call(ana.token, "POST", `/medicines/${archived.id}/archive`)).status).toBe(200);
    const courseEnd = await call(ana.token, "PUT", `/medicines/${finished.id}/course-end`, {
      courseEndsAt: minutesAfter(start, 10),
      courseEndsAtStock: null,
    });
    expect(courseEnd.status).toBe(200);
    await register(ana.token);
    server.store.subscribers.delete(ana.accountId);

    await runAt(eightAm);
    expect(sent()).toMatchObject([{ kind: "doses_due", title: "It's time to take Losartana" }]);
    await runAt(minutesAfter(eightAm, 30));
    expect(sent()).toMatchObject([{ kind: "doses_follow_up", title: "Have you taken Losartana?" }]);
  });
});

describe("ACC-5 and ACC-6: signing out and deleting the account", () => {
  test("ACC-5: a removed device is no longer listed and gets no reminders", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    const phone = await register(ana.token);
    const kept = await register(ana.token);

    expect((await call(ana.token, "DELETE", `/devices/${phone.id}`)).status).toBe(204);
    expect((await call(ana.token, "DELETE", `/devices/${phone.id}`)).status).toBe(204);

    expect((await devices(ana.token)).map(({ id }) => id)).toEqual([kept.id]);
    await runAt(eightAm);
    expect(sent().map(({ to }) => to)).toEqual([kept.pushToken]);
  });

  test("a device can't be removed from another account", async () => {
    const ana = await signUp();
    const bia = await signUp("bia@example.com");
    const phone = await register(ana.token);
    await call(bia.token, "DELETE", `/devices/${phone.id}`);
    expect(await devices(ana.token)).toHaveLength(1);
  });

  test("ACC-6: deleting the account deletes its devices, deliveries and alarms", async () => {
    const ana = await signUp();
    await create(ana.token, "Varfarina", {
      alert: "alarm",
      schedules: [daily(["08:00", "20:00"])],
    });
    const phone = await register(ana.token);
    const doses = await dueDoses(ana.token);
    await call(ana.token, "PUT", `/devices/${phone.id}/alarms`, { doseIds: [doses[0]?.id] });
    await runAt("2026-12-04T23:00:00.000Z");
    expect(await server.rowsIn("deliveries")).toBe(1);

    expect((await call(ana.token, "POST", "/auth/delete-user", {})).status).toBe(200);

    expect(await server.rowsIn("devices")).toBe(0);
    expect(await server.rowsIn("deliveries")).toBe(0);
    expect(await server.rowsIn("alarm_coverage")).toBe(0);
  });
});

test("the reminder job reads and writes through indexes, never a whole table", async () => {
  const ana = await signUp();
  await create(ana.token, "Losartana", { stock: 3, schedules: [daily(["10:00"])] });
  await create(ana.token, "Varfarina", { alert: "alarm", schedules: [daily(["10:00"])] });
  const phone = await register(ana.token);
  const doses = await dueDoses(ana.token);
  await call(ana.token, "PUT", `/devices/${phone.id}/alarms`, { doseIds: [doses[0]?.id] });
  clock.now = "2026-12-04T13:00:00.000Z";

  const statements = await server.jobQueryPlans(clock.now);

  expect(server.push.sent.length).toBeGreaterThan(0);
  expect(
    statements.filter(({ plan }) =>
      plan.some((step) => /^SCAN (?!CONSTANT ROW|\d+-ROW VALUES CLAUSE)/.test(step)),
    ),
  ).toEqual([]);
});

describe("a reminder that never reaches the phone is reported", () => {
  function reportsSince(before: number) {
    return server.errorReports().slice(before);
  }

  test("a reminder the push service refuses is reported once, with its code, and the phone stays on", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    const phone = await register(ana.token);
    server.push.refuse(phone.pushToken, "MessageTooBig");
    const before = server.errorReports().length;

    await runAt(eightAm);
    await runAt(minutesAfter(eightAm, 1));
    await runAt(minutesAfter(eightAm, 16));

    expect(reportsSince(before)).toEqual([
      { type: "MessageTooBig", causes: [], where: "job", task: "reminders push" },
    ]);
    expect(await devices(ana.token)).toMatchObject([{ id: phone.id, disabledAt: null }]);
  });

  test("Apple's refusal arrives in the receipt: read 15 minutes later, reported once, and the phone stays on", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    const phone = await register(ana.token);
    server.push.refuseLater(phone.pushToken, "DeveloperError", "BadDeviceToken");
    const before = server.errorReports().length;

    await runAt(eightAm);
    expect(sent()).toHaveLength(1);
    await runAt(minutesAfter(eightAm, 14));
    expect(reportsSince(before)).toEqual([]);
    await runAt(minutesAfter(eightAm, 15));
    await runAt(minutesAfter(eightAm, 16));
    await runAt(minutesAfter(eightAm, 17));

    expect(reportsSince(before)).toEqual([
      {
        type: "DeveloperError",
        causes: ["BadDeviceToken"],
        where: "job",
        task: "reminders receipts",
      },
    ]);
    expect(await devices(ana.token)).toMatchObject([{ id: phone.id, disabledAt: null }]);
  });

  test("a phone the push service drops after accepting the reminder is turned off when its receipt is read", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    const kept = await register(ana.token);
    const gone = await register(ana.token);
    server.push.rejectLater(gone.pushToken);
    const before = server.errorReports().length;

    await runAt(eightAm);
    expect(sent().map(({ to }) => to)).toEqual([kept.pushToken, gone.pushToken]);
    const readAt = minutesAfter(eightAm, 15);
    await runAt(readAt);

    expect(await devices(ana.token)).toMatchObject([
      { id: kept.id, disabledAt: null },
      { id: gone.id, disabledAt: readAt },
    ]);
    expect(reportsSince(before)).toEqual([]);
    await runAt(minutesAfter(eightAm, 30));
    expect(sent().map(({ to }) => to)).toEqual([kept.pushToken]);
  });

  test("when the push service can't be reached, the reminder is lost and reported, and never sent twice", async () => {
    const ana = await signUp();
    await create(ana.token, "Losartana");
    await register(ana.token);
    server.push.unreachable = true;
    const before = server.errorReports().length;

    await runAt(eightAm);
    server.push.unreachable = false;
    await runAt(minutesAfter(eightAm, 1));

    expect(sent()).toEqual([]);
    expect(reportsSince(before)).toEqual([
      { type: "PushServiceUnreachable", causes: [], where: "job", task: "reminders push" },
    ]);
  });

  test("what reaches error reporting carries no push token, medicine name or reminder text", async () => {
    const marked = "MARK7f3a";
    const ana = await signUp();
    await create(ana.token, `Losartana ${marked}`);
    const refusedNow = await register(ana.token, { pushToken: `ExponentPushToken[${marked}-now]` });
    const refusedLater = await register(ana.token, {
      pushToken: `ExponentPushToken[${marked}-later]`,
    });
    const expo = fakeExpoApi();
    expo.state.refused.set(refusedNow.pushToken, { code: "MessageTooBig" });
    expo.state.later.set(refusedLater.pushToken, {
      code: "DeveloperError",
      provider: "BadDeviceToken",
    });
    const bodies: string[] = [];
    const pending: Promise<unknown>[] = [];
    const reporting = createPostHogServerErrorReporting("phc_reminder_privacy_test", {
      host: "https://posthog.test",
      waitUntil: (work) => pending.push(work),
      fetch: async (_url, init) => {
        const request = new Request("https://posthog.test", { method: "POST", ...init });
        const gzipped = request.headers.get("content-encoding") === "gzip";
        const body = gzipped
          ? request.body?.pipeThrough(new DecompressionStream("gzip"))
          : request.body;
        bodies.push(await new Response(body).text());
        return Response.json({ results: {} });
      },
    });
    const instead = { push: expoPush({ request: expo.request }), reporting };

    clock.now = eightAm;
    await server.runJob(eightAm, undefined, instead);
    clock.now = minutesAfter(eightAm, 15);
    await server.runJob(clock.now, undefined, instead);
    await Promise.all(pending);

    const sentText = bodies.join("\n");
    expect(sentText).toContain("MessageTooBig");
    expect(sentText).toContain("BadDeviceToken");
    expect(sentText).not.toContain(marked);
    expect(sentText).not.toContain("ExponentPushToken");
    expect(sentText).not.toContain("Losartana");
    expect(sentText).not.toContain("time to take");
  });
});

test("REM-3 and REM-4: both amounts on one medicine are visible and taken together", async () => {
  const { token } = await signUp();
  await create(token, "Mira", {
    stock: 30,
    schedules: [
      daily(["08:00"]),
      { ...daily(["08:00"]), unit: "week", weekdays: [5], times: [{ time: "08:00", amount: 2 }] },
    ],
  });
  await register(token);
  const portuguese = await register(token, { language: "pt-BR" });

  await runAt(eightAm);
  await runAt(minutesAfter(eightAm, 30));
  expect(server.push.sent).toHaveLength(4);
  for (const message of server.push.sent) {
    if (message.kind !== "alert" || !("doses" in message.data)) throw new Error("Expected doses");
    expect(message.data.doses).toHaveLength(2);
    expect(message.title).toContain("Mira");
    expect(message.body?.split("\n").sort()).toEqual(
      message.token === portuguese.pushToken
        ? ["1 comprimido de Mira", "2 comprimidos de Mira"]
        : ["1 pill of Mira", "2 pills of Mira"],
    );
  }
  const followUp = server.push.sent.at(-1)!;
  if (!("doses" in followUp.data)) throw new Error("Expected a dose action");
  expect((await call(token, "POST", "/doses/take", { doses: followUp.data.doses })).status).toBe(
    200,
  );
  expect(await (await call(token, "GET", "/medicines")).json()).toMatchObject([{ stock: 27 }]);
});

test("REM-5: use the first review time in the group and recalculate after a partial take", async () => {
  const ana = await signUp();
  const first = await create(ana.token, "A", { schedules: [daily(["08:00", "16:00"])] });
  await create(ana.token, "B", { schedules: [daily(["08:00", "18:00"])] });
  await register(ana.token);
  await runAt(eightAm);
  expect(server.push.sent[0]?.data).toMatchObject({ reviewAt: minutesAfter(eightAm, 432) });
  const due = (await today(ana.token)).groups[0]?.doses.find((d) => d.medicineId === first.id);
  if (!due) throw new Error("No morning dose");
  expect(
    (
      await call(ana.token, "POST", "/doses/take", {
        doses: [{ id: due.id, version: due.version }],
      })
    ).status,
  ).toBe(200);
  await runAt(minutesAfter(eightAm, 30));
  expect(server.push.sent.at(-1)?.data).toMatchObject({
    kind: "doses_follow_up",
    reviewAt: minutesAfter(eightAm, 540),
  });
});

describe("PPL-2: reminders for several people in one account", () => {
  async function addPerson(token: string, name: string) {
    const response = await server.fetch(`${testOrigin}/api/people`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        [timeZoneHeader]: saoPaulo,
      },
      body: JSON.stringify({ id: crypto.randomUUID(), name }),
    });
    expect(response.status).toBe(201);
    return (await response.json()) as Person;
  }

  const titles = () =>
    server.push.sent
      .splice(0)
      .map((message) => (message.kind === "silent" ? null : [message.title, message.body]));

  test("two people's doses at one time come as one reminder each, named, with only that person's doses", async () => {
    const ana = await signUp();
    const own = await create(ana.token, "Losartana");
    const mother = await addPerson(ana.token, "Mãe");
    const hers = await create(ana.token, "Losartana", { personId: mother.id });
    await register(ana.token);
    await register(ana.token, { language: "pt-BR" });
    const [ownDose, herDose] = [own, hers].map(
      async ({ id }) => (await dueDoses(ana.token)).find(({ medicineId }) => medicineId === id)?.id,
    );

    await runAt(eightAm);
    const doses = server.push.sent.map((message) =>
      message.data.kind === "doses_due" ? message.data.doses.map(({ id }) => id).join() : "",
    );
    const expected = [await ownDose, await ownDose, await herDose, await herDose].map(String);
    expect(doses.toSorted()).toEqual(expected.toSorted());
    const words = titles().map((message) => message?.join(" | ") ?? "");
    expect(words.toSorted()).toEqual([
      "Está na hora de tomar Losartana | Tomar 1 comprimido de Losartana.",
      "It's time to take Losartana | Take 1 pill of Losartana.",
      "Mãe: hora de tomar Losartana | 1 comprimido de Losartana",
      "Mãe: time to take Losartana | 1 pill of Losartana",
    ]);

    await take(ana.token, [own]);
    server.push.sent.length = 0;
    await runAt(minutesAfter(eightAm, 30));
    expect(titles()).toEqual([
      ["Mãe: was Losartana taken?", "1 pill was due at 8:00 AM."],
      ["Mãe: já tomou Losartana?", "Era para tomar 1 comprimido às 8:00."],
    ]);
  });

  test("one person's next dose never drops another person's follow-up", async () => {
    const ana = await signUp();
    const mother = await addPerson(ana.token, "Mãe");
    await create(ana.token, "Varfarina", { schedules: [daily(["08:40"])] });
    await create(ana.token, "Losartana", { personId: mother.id });
    await create(ana.token, "Metformina", { personId: mother.id });
    await register(ana.token);

    await runAt(eightAm);
    expect(titles()).toEqual([
      ["Mãe: time to take the medicines", "1 pill of Losartana\n1 pill of Metformina"],
    ]);
    await runAt(minutesAfter(eightAm, 30));
    expect(titles().map((message) => message?.[0])).toEqual(["Mãe: were the medicines taken?"]);
  });

  test("snoozing one person's reminder leaves the other's follow-up, and each asks with the medicine's own verb", async () => {
    const ana = await signUp();
    const mother = await addPerson(ana.token, "Mãe");
    const own = await create(ana.token, "Losartana");
    await create(ana.token, "Hidratante", { form: "cream", personId: mother.id });
    await register(ana.token);
    await runAt(eightAm);
    expect(
      titles()
        .map((message) => message?.[0] ?? "")
        .toSorted(),
    ).toEqual(["It's time to take Losartana", "Mãe: time to use Hidratante"]);

    clock.now = minutesAfter(eightAm, 1);
    const doses = (await dueDoses(ana.token)).filter(({ medicineId }) => medicineId === own.id);
    const snoozed = await call(ana.token, "POST", "/doses/snooze", {
      doses: doses.map(({ id, version }) => ({ id, version })),
      minutes: 5,
    });
    expect(snoozed.status).toBe(200);
    await runAt(minutesAfter(eightAm, 6));
    expect(titles().map((message) => message?.[0])).toEqual(["It's time to take Losartana"]);
    await runAt(minutesAfter(eightAm, 30));
    expect(titles().map((message) => message?.[0])).toEqual(["Mãe: was Hidratante used?"]);
  });

  test("at 10:00 each person's low stock and ending course come once, and the holder's switch covers everyone", async () => {
    const ana = await signUp();
    const mother = await addPerson(ana.token, "Mãe");
    await create(ana.token, "Losartana", { stock: 3 });
    await create(ana.token, "Metformina", {
      stock: 3,
      personId: mother.id,
      courseEndsAt: "2026-12-06T03:00:00.000Z",
    });
    await register(ana.token);

    await runAt("2026-12-04T13:00:00.000Z");
    const dailyTitles = () =>
      titles()
        .map((message) => message?.[0] ?? "")
        .filter((title) => !/tak/.test(title))
        .toSorted();
    expect(dailyTitles()).toEqual([
      "Mãe: Metformina ends tomorrow",
      "Mãe: time to refill Metformina",
      "Time to refill Losartana",
    ]);

    const off = await call(ana.token, "PATCH", "/reminders/preferences", { lowStockAlerts: false });
    expect(off.status).toBe(200);
    await runAt("2026-12-05T13:00:00.000Z");
    expect(dailyTitles()).toEqual([]);
  });
});
