import { oldRemindersKey } from "../reminders/old-reminders.ts";
import {
  CapshugOfflineError,
  changeNameMutationOptions,
  sessionQueryOptions,
  signOutMutationOptions,
  updateMedicineMutationOptions,
  updateReminderPreferencesMutationOptions,
  takeDosesMutationOptions,
  type CapshugClient,
} from "@capshug/client";
import { testCapshug } from "@capshug/client/testing";
import type { AlarmAccess } from "@quintal/apple";
import { createLocalAlarmClock } from "@quintal/apple/local";
import { translator } from "@capshug/i18n";
import { errorContextSchema } from "@quintal/integrations/mobile";
import { createLocalErrorReporting } from "@quintal/integrations/error-reporting/local";
import { focusManager, MutationObserver, QueryClient } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { alarmAccessKey, keepAlarmsCurrent } from "./keep-current.ts";

const phoneId = "00000000-0000-4000-8000-00000000f001";

async function setUp(access: AlarmAccess = "allowed", preserveOld = async () => false) {
  let made = 0;
  const client = await testCapshug({
    now: () => "2026-12-04T10:00:00.000Z",
    timeZone: () => "America/Sao_Paulo",
    newId: () => `a0000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`,
  });
  const reports: string[][] = [];
  const report = client.reportAlarmCoverage.bind(client);
  client.reportAlarmCoverage = async (deviceId, coverage) => {
    await report(deviceId, coverage);
    reports.push([...coverage.doseIds]);
  };
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const alarms = createLocalAlarmClock({ access });
  const errors = createLocalErrorReporting(errorContextSchema);
  const switched: string[][] = [];
  const keeping = keepAlarmsCurrent({
    clock: alarms.clock,
    preserveOld,
    client,
    queryClient,
    t: translator("en"),
    deviceId: async () => phoneId,
    ready: Promise.resolve(),
    reporting: errors.reporting,
    now: () => Date.parse("2026-12-04T10:00:00.000Z"),
    onSwitchedToNotifications: (names) => switched.push([...names]),
  });
  return {
    switched,
    client,
    queryClient,
    alarms,
    errors,
    keeping,
    reports,
  };
}

function returnToApp() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

function register(client: CapshugClient) {
  return client.registerDevice({
    id: phoneId,
    pushToken: "ExponentPushToken[phone]",
    platform: "ios",
    language: "en",
    criticalAlertsEnabled: false,
    reminderVerbs: ["take", "use", "apply", "inject"],
  });
}

async function addMedicines(client: CapshugClient) {
  for (const [name, alert] of [
    ["Varfarina", "alarm"],
    ["Losartana", "notification"],
  ] as const) {
    await client.createMedicine({
      id: client.newId(),
      name,
      form: "pill",
      alert,
      schedules: [
        {
          id: client.newId(),
          kind: "times",
          startsOn: "2026-12-04",
          times: [
            { time: "08:00", amount: 1 },
            { time: "20:00", amount: 1 },
          ],
          every: 1,
          unit: "day",
        },
      ],
    });
  }
}

const threeDays = [
  "2026-12-04T11:00:00.000Z",
  "2026-12-04T23:00:00.000Z",
  "2026-12-05T11:00:00.000Z",
  "2026-12-05T23:00:00.000Z",
  "2026-12-06T11:00:00.000Z",
  "2026-12-06T23:00:00.000Z",
];

const times = (alarms: ReturnType<typeof createLocalAlarmClock>) =>
  alarms.scheduled().map(({ at }) => at);

test("REM-17: alarm replacement waits for the handoff, including on a return to the app", async () => {
  let preserving = true;
  const { client, alarms, keeping, queryClient } = await setUp("allowed", async () => preserving);
  const replace = vi.spyOn(alarms.clock, "replace");
  await addMedicines(client);
  await register(client);
  returnToApp();
  await keeping.refresh();
  expect(replace).not.toHaveBeenCalled();
  preserving = false;
  queryClient.setQueryData(oldRemindersKey, false);
  await vi.waitFor(() => expect(times(alarms)).toHaveLength(threeDays.length));
  keeping.stop();
});

test("REM-9: the next three days of Alarm doses ring on this phone, which tells the server they're covered", async () => {
  const { client, queryClient, alarms, errors, keeping, reports } = await setUp();
  await keeping.refresh();
  expect(alarms.scheduled()).toEqual([]);

  await addMedicines(client);
  await register(client);
  returnToApp();
  await vi.waitFor(() => expect(times(alarms)).toEqual(threeDays));
  await vi.waitFor(() => expect(reports.at(-1)).toHaveLength(threeDays.length));
  const [first] = alarms.scheduled();
  expect(first).toEqual({
    id: expect.any(String),
    at: "2026-12-04T11:00:00.000Z",
    title: "It's time to take Varfarina",
    take: {
      label: "Mark as taken",
      doses: [{ id: first?.id, version: 1, reviewAt: "2026-12-04T21:48:00.000Z" }],
    },
  });
  expect(reports.at(-1)).toEqual(alarms.scheduled().map(({ id }) => id));

  await new MutationObserver(queryClient, takeDosesMutationOptions(client)).mutate({
    doses: [...(first?.take?.doses ?? [])],
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  await vi.waitFor(() => expect(times(alarms)).toEqual(threeDays.slice(1)));
  await vi.waitFor(() => expect(reports.at(-1)).toEqual(alarms.scheduled().map(({ id }) => id)));
  expect(errors.read()).toEqual([]);
  keeping.stop();
});

test("REM-9: only doses whose alarm iOS scheduled are reported as covered, though it answers in capitals", async () => {
  const { client, alarms, keeping, reports } = await setUp();
  const replace = alarms.clock.replace.bind(alarms.clock);
  alarms.clock.replace = async (planned) =>
    (await replace(planned.slice(1))).map((id) => id.toUpperCase());
  await addMedicines(client);
  await register(client);
  await keeping.refresh();
  expect(times(alarms)).toEqual(threeDays.slice(1));
  expect(reports.at(-1)).toEqual(alarms.scheduled().map(({ id }) => id));
  keeping.stop();
});

test("REM-9: when alarm access is refused, Alarm medicines remind with a notification instead, and the person is told", async () => {
  const { client, alarms, errors, keeping, reports, switched } = await setUp("denied");
  await addMedicines(client);
  await register(client);
  await keeping.refresh();
  expect(alarms.scheduled()).toEqual([]);
  expect((await client.listMedicines()).map(({ name, alert }) => [name, alert])).toEqual([
    ["Losartana", "notification"],
    ["Varfarina", "notification"],
  ]);
  expect(switched).toEqual([["Varfarina"]]);
  expect(reports).toEqual([[]]);
  await keeping.refresh();
  expect(switched).toHaveLength(1);
  expect(errors.read()).toEqual([]);
  keeping.stop();
});

test("REM-9: alarms turned off in the device settings switch to notifications on the next open", async () => {
  const { client, alarms, keeping, reports, switched } = await setUp();
  await addMedicines(client);
  await register(client);
  await keeping.refresh();
  expect(alarms.scheduled()).toHaveLength(threeDays.length);
  alarms.setAccess("denied");
  returnToApp();
  await vi.waitFor(() => expect(switched).toEqual([["Varfarina"]]));
  await vi.waitFor(() => expect(reports.at(-1)).toEqual([]));
  expect((await client.listMedicines()).every(({ alert }) => alert === "notification")).toBe(true);
  keeping.stop();
});

test("REM-9: before alarm access is asked, an Alarm medicine stays on Alarm", async () => {
  const { client, keeping, switched } = await setUp("not_asked");
  await addMedicines(client);
  await keeping.refresh();
  expect(switched).toEqual([]);
  expect((await client.listMedicines()).map(({ alert }) => alert)).toContain("alarm");
  keeping.stop();
});

test("REM-9: a dose taken on another device stops its alarm here", async () => {
  const { client, alarms, keeping } = await setUp();
  await addMedicines(client);
  await keeping.refresh();
  const [first, ...others] = alarms.scheduled();
  await client.takeDoses({
    doses: [...(first?.take?.doses ?? [])],
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  await keeping.resolved([first?.id ?? ""]);
  expect(alarms.scheduled()).toEqual(others);
  keeping.stop();
});

test("REM-9: a dose taken while the alarms are being written loses its alarm too", async () => {
  const { client, alarms, keeping } = await setUp();
  await addMedicines(client);
  await keeping.refresh();
  const [first, ...others] = alarms.scheduled();
  const days = vi.spyOn(client, "day");
  const release = client.holdNext("listMedicines");
  const writing = keeping.refresh();
  await vi.waitFor(() => expect(days).toHaveBeenCalled());
  await Promise.all(days.mock.results.map(({ value }) => value));
  await client.takeDoses({
    doses: [...(first?.take?.doses ?? [])],
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  const next = keeping.refresh();
  release();
  await Promise.all([writing, next]);
  await vi.waitFor(() => expect(alarms.scheduled()).toEqual(others));
  keeping.stop();
});

test("REM-9: signing out takes the alarms off this phone", async () => {
  const { client, queryClient, alarms, keeping } = await setUp();
  await addMedicines(client);
  await keeping.refresh();
  expect(alarms.scheduled()).toHaveLength(threeDays.length);
  await new MutationObserver(queryClient, signOutMutationOptions(client)).mutate();
  await vi.waitFor(() => expect(alarms.scheduled()).toEqual([]));
  keeping.stop();
});

test("REM-9: a phone without AlarmKit leaves Alarm doses to the server's pushes", async () => {
  const { client, alarms, keeping, reports } = await setUp("unsupported");
  await addMedicines(client);
  await keeping.refresh();
  expect(alarms.scheduled()).toEqual([]);
  expect(reports).toEqual([]);
  keeping.stop();
});

test("REM-9: a phone a day ahead of the account's time zone still rings from that morning on", async () => {
  const { client, alarms, keeping } = await setUp();
  await addMedicines(client);
  vi.stubEnv("TZ", "Pacific/Kiritimati");
  await keeping.refresh();
  vi.unstubAllEnvs();
  expect(times(alarms)).toEqual(threeDays);
  keeping.stop();
});

test("REM-9: once alarms are allowed, the doses ring without leaving the app", async () => {
  const { client, queryClient, alarms, keeping } = await setUp("not_asked");
  await addMedicines(client);
  await keeping.refresh();
  expect(alarms.scheduled()).toEqual([]);
  await alarms.clock.requestAccess();
  await queryClient.query({ queryKey: alarmAccessKey, queryFn: () => alarms.clock.access() });
  await vi.waitFor(() => expect(alarms.scheduled()).toHaveLength(threeDays.length));
  keeping.stop();
});

test("REM-9: profile and preference changes skip listMedicines, but a medicine edit refreshes it", async () => {
  const { client, queryClient, keeping } = await setUp();
  await addMedicines(client);
  await queryClient.query(sessionQueryOptions(client));
  await keeping.refresh();
  const [medicine] = await client.listMedicines();
  if (!medicine) throw new Error("Expected a medicine.");
  const fetch = vi.spyOn(client, "listMedicines");
  await new MutationObserver(queryClient, changeNameMutationOptions(client)).mutate({
    name: "Ana",
  });
  await new MutationObserver(queryClient, updateReminderPreferencesMutationOptions(client)).mutate({
    lowStockAlerts: false,
  });
  expect(fetch).not.toHaveBeenCalled();
  await new MutationObserver(queryClient, updateMedicineMutationOptions(client)).mutate({
    medicineId: medicine.id,
    changes: { version: medicine.version, name: "New name" },
  });
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  keeping.stop();
});

async function addMothers(client: CapshugClient, times: string[]) {
  const mother = await client.createPerson({ id: client.newId(), name: "Mãe" });
  await client.createMedicine({
    id: client.newId(),
    personId: mother.id,
    name: "Metformina",
    form: "pill",
    alert: "alarm",
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-12-04",
        times: times.map((time) => ({ time, amount: 1 })),
        every: 1,
        unit: "day",
      },
    ],
  });
}

test("PPL-2: a dose of a shared alarm taken elsewhere leaves the alarm for the other person", async () => {
  const { client, alarms, keeping } = await setUp();
  await addMedicines(client);
  await addMothers(client, ["08:00"]);
  await register(client);
  await keeping.refresh();
  const shared = alarms.scheduled()[0];
  const morning = (await client.day("2026-12-04")).groups.find(({ dueAt }) => dueAt === shared?.at);
  const doseIds = morning?.doses.map(({ id }) => id) ?? [];
  expect(doseIds.length).toBeGreaterThan(1);
  vi.spyOn(client, "listMedicines").mockRejectedValue(new CapshugOfflineError());
  await keeping.resolved(doseIds);
  expect(alarms.scheduled()[0]).toEqual(shared);
  keeping.stop();
});

test("PPL-2: another person's alarm starts with their name, and one that rings for two people names both and has only Stop", async () => {
  const { client, alarms, keeping } = await setUp();
  await addMedicines(client);
  await register(client);
  await addMothers(client, ["08:00", "12:00"]);
  await keeping.refresh();
  const [both, hers, own] = alarms.scheduled();
  expect(both).toMatchObject({
    at: "2026-12-04T11:00:00.000Z",
    title: "Time for medicines: Me and Mãe",
    take: null,
  });
  expect(hers).toMatchObject({
    at: "2026-12-04T15:00:00.000Z",
    title: "Mãe: time to take Metformina",
    take: { label: "Mark as taken" },
  });
  expect(own).toMatchObject({
    at: "2026-12-04T23:00:00.000Z",
    title: "It's time to take Varfarina",
    take: { label: "Mark as taken" },
  });
  keeping.stop();
});
