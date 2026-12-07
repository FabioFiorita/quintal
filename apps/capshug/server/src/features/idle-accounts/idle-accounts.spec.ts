import {
  timeZoneHeader,
  type CreateMedicine,
  type DeviceLanguage,
  type RegisterDevice,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";
import { IdleAccountsError } from "./job.ts";

const start = "2026-12-04T10:00:00.000Z";
const clock = { now: start };
const server = await createTestApp({ now: () => clock.now });
const saoPaulo = "America/Sao_Paulo";
const eightAm = "2026-12-04T11:00:00.000Z";

beforeEach(async () => {
  clock.now = start;
  await server.reset();
  server.store.subscribeEveryone = false;
});

function later(instant: string, days: number, hours = 0) {
  return new Date(Date.parse(instant) + (days * 24 + hours) * 60 * 60 * 1000).toISOString();
}

function call(token: string, method: string, path: string, body?: unknown) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      [timeZoneHeader]: saoPaulo,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function open(token: string, at: string, language: DeviceLanguage = "en") {
  clock.now = at;
  expect((await call(token, "POST", "/opened", { language })).status).toBe(204);
}

/** An account that subscribed for its first half hour, saved a medicine and a phone, then lapsed. */
async function lapsedAccount({ opened = true } = {}) {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email: "ana@example.com", password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  const { user } = (await response.json()) as { user: { id: string } };
  const token = response.headers.get("set-auth-token") ?? "";
  server.store.subscribe(user.id, later(start, 0, 0.5));
  const medicine = await call(token, "POST", "/medicines", {
    id: crypto.randomUUID(),
    name: "Losartana",
    form: "pill",
    schedules: [
      {
        id: crypto.randomUUID(),
        kind: "times",
        startsOn: "2026-12-01",
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  } satisfies CreateMedicine);
  expect(medicine.status).toBe(201);
  const device = await call(token, "POST", "/devices", {
    id: crypto.randomUUID(),
    pushToken: "ExponentPushToken[ana-phone]",
    platform: "ios",
    language: "en",
    criticalAlertsEnabled: false,
  } satisfies RegisterDevice);
  expect(device.status).toBe(200);
  if (opened) await open(token, start);
  return { token, accountId: user.id };
}

async function idleRun(at: string) {
  clock.now = at;
  await server.runIdleAccounts(at);
}

async function reminderRun(at: string) {
  clock.now = at;
  await server.runJob(at);
}

function pushes() {
  const sent = [...server.push.sent];
  server.push.sent.length = 0;
  return sent.flatMap((message) =>
    message.kind === "alert" ? [{ title: message.title, kind: message.data.kind }] : [],
  );
}

function emails() {
  const sent = [...server.trialEmails];
  server.trialEmails.length = 0;
  return sent.map(({ to, subject }) => ({ to, subject }));
}

const lastPush = { title: "Still taking your medicines?", kind: "still_taking" };
const reminder = { title: "Time to take Losartana", kind: "doses_due" };

describe("SUB-12: an account without a subscription that nobody opens", () => {
  test("gets one last push after 30 days, then no reminders until the app is opened again", async () => {
    const ana = await lapsedAccount();

    await reminderRun(later(eightAm, 29));
    expect(pushes()).toEqual([reminder]);
    await idleRun(later(start, 29, 23));
    expect(pushes()).toEqual([]);

    await idleRun(later(start, 30, 1));
    expect(pushes()).toEqual([lastPush]);
    await idleRun(later(start, 30, 2));
    await idleRun(later(start, 45));
    expect(pushes()).toEqual([]);

    await reminderRun(later(eightAm, 31));
    await reminderRun(later(eightAm, 32));
    expect(pushes()).toEqual([]);

    await open(ana.token, later(eightAm, 32, 3));
    await reminderRun(later(eightAm, 33));
    expect(pushes()).toEqual([reminder]);
  });

  test("is deleted a year after it was last opened, with emails 30 and 7 days before, through Delete account's own steps", async () => {
    const ana = await lapsedAccount();
    await idleRun(later(start, 31));
    expect(pushes()).toEqual([lastPush]);

    await idleRun(later(start, 334));
    expect(emails()).toEqual([]);
    await idleRun(later(start, 335, 1));
    await idleRun(later(start, 335, 2));
    expect(emails()).toEqual([
      { to: "ana@example.com", subject: "Your Capshug account will be deleted on December 4" },
    ]);

    await idleRun(later(start, 358));
    expect(emails()).toEqual([]);
    await idleRun(later(start, 358, 1));
    await idleRun(later(start, 358, 2));
    expect(emails()).toEqual([
      {
        to: "ana@example.com",
        subject: "Last notice: your Capshug account will be deleted on December 4",
      },
    ]);

    await idleRun(later(start, 365));
    expect(await server.rowsIn("user")).toBe(1);
    await idleRun(later(start, 365, 1));
    expect(await server.rowsIn("user")).toBe(0);
    expect(await server.rowsIn("medicines")).toBe(0);
    expect(await server.rowsIn("devices")).toBe(0);
    expect(await server.rowsIn("app_opens")).toBe(0);
    expect(server.store.deleted).toEqual([ana.accountId]);
    await idleRun(later(start, 366));
    expect([...pushes(), ...emails()]).toEqual([]);
  });

  test("opening the app cancels the deletion and starts the count again", async () => {
    const ana = await lapsedAccount();
    await idleRun(later(start, 31));
    await idleRun(later(start, 335, 1));
    expect(emails()).toHaveLength(1);
    pushes();

    await open(ana.token, later(start, 340));
    await idleRun(later(start, 358, 1));
    await idleRun(later(start, 366));
    expect(emails()).toEqual([]);
    expect(await server.rowsIn("user")).toBe(1);

    await idleRun(later(start, 369, 23));
    expect(pushes()).toEqual([]);
    await idleRun(later(start, 370, 1));
    expect(pushes()).toEqual([lastPush]);
  });

  test("is never deleted before both emails went out, and a late email moves the date", async () => {
    await lapsedAccount();
    await idleRun(later(start, 31));
    server.email.outage = true;

    await expect(idleRun(later(start, 335, 1))).rejects.toThrow(IdleAccountsError);
    await expect(idleRun(later(start, 370))).rejects.toThrow(IdleAccountsError);
    expect(await server.rowsIn("user")).toBe(1);

    server.email.outage = false;
    await idleRun(later(start, 370, 1));
    expect(emails()).toEqual([
      { to: "ana@example.com", subject: "Your Capshug account will be deleted on January 8" },
    ]);
    await idleRun(later(start, 393, 1));
    expect(emails()).toMatchObject([{ subject: expect.stringMatching(/^Last notice/) }]);
    await idleRun(later(start, 400));
    expect(await server.rowsIn("user")).toBe(1);
    await idleRun(later(start, 400, 1));
    expect(await server.rowsIn("user")).toBe(0);
  });

  test("an account from before this rule starts its count when the job first sees it", async () => {
    await lapsedAccount({ opened: false });

    await idleRun(later(start, 400));
    expect([...pushes(), ...emails()]).toEqual([]);
    expect(await server.rowsIn("user")).toBe(1);
    await idleRun(later(start, 429));
    expect(pushes()).toEqual([]);
    await idleRun(later(start, 430, 1));
    expect(pushes()).toEqual([lastPush]);
  });

  test("a subscriber is never asked, warned or deleted, even when only RevenueCat knows they renewed", async () => {
    const ana = await lapsedAccount();
    server.store.subscribe(ana.accountId, "2031-01-01T00:00:00.000Z");

    for (const day of [31, 336, 359, 366, 400, 800]) await idleRun(later(start, day, 1));
    await reminderRun(later(eightAm, 801));

    expect(pushes()).toEqual([reminder]);
    expect(emails()).toEqual([]);
    expect(await server.rowsIn("user")).toBe(1);
    expect(server.store.deleted).toEqual([]);
  });

  test("while RevenueCat can't answer, nothing happens to the account", async () => {
    await lapsedAccount();
    server.store.unreachable = true;

    await idleRun(later(start, 31));
    await reminderRun(later(eightAm, 32));
    expect(pushes()).toEqual([reminder]);

    server.store.unreachable = false;
    await idleRun(later(start, 32, 1));
    expect(pushes()).toEqual([lastPush]);
  });

  test("opening the app writes at most once an hour, or when the language changes", async () => {
    const ana = await lapsedAccount();
    await open(ana.token, later(start, 0, 0.5));
    expect(await server.lastOpened(ana.accountId)).toEqual({ openedAt: start, language: "en" });
    await open(ana.token, later(start, 0, 0.75), "pt-BR");
    expect(await server.lastOpened(ana.accountId)).toEqual({
      openedAt: later(start, 0, 0.75),
      language: "pt-BR",
    });
    await open(ana.token, later(start, 0, 1.8), "pt-BR");
    expect(await server.lastOpened(ana.accountId)).toEqual({
      openedAt: later(start, 0, 1.8),
      language: "pt-BR",
    });
  });
});
