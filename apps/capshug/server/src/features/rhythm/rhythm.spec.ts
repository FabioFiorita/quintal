import {
  timeZoneHeader,
  type Achievements,
  type CreateMedicine,
  type DoseChanges,
  type History,
  type Medicine,
  type Rhythm,
  type ScheduleInput,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { addDays } from "../medicines/occurrences.pure.ts";
import { createTestApp, testOrigin } from "../../../testing.ts";

const clock = { now: "" };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());

async function signUp(email: string) {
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

function daily(times: string[], startsOn: string): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

async function create(token: string, name: string, times: string[], startsOn: string) {
  const made = await json<Medicine>(
    await call(token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      form: "pill",
      name,
      schedules: [daily(times, startsOn)],
    } satisfies CreateMedicine),
    201,
  );
  return made.id;
}

function eveningOf(date: string) {
  return `${addDays(date, 1)}T01:30:00.000Z`;
}

async function liveThrough(
  token: string,
  from: string,
  to: string,
  takenOn: (date: string) => [medicineId: string, time: string][],
) {
  for (const date of dates(from, to)) {
    clock.now = eveningOf(date);
    await server.runJob();
    await takeOnTime(token, date, takenOn(date));
  }
}

async function takeOnTime(
  token: string,
  date: string,
  doses: [medicineId: string, time: string][],
) {
  const day = await json<History>(await call(token, "GET", `/history?date=${date}`));
  for (const [medicineId, time] of doses) {
    const dose = day.doses.find(
      (found) => found.medicineId === medicineId && found.localDue === `${date}T${time}`,
    );
    if (!dose) throw new Error(`No dose of ${medicineId} at ${date} ${time}`);
    await json<DoseChanges>(
      await call(token, "PATCH", `/doses/${dose.id}`, {
        version: dose.version,
        status: "taken",
        takenAt: `${date}T${time}:00-03:00`,
      }),
    );
  }
}

function dates(from: string, to: string) {
  const all: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) all.push(date);
  return all;
}

describe("RHY-1: your rhythm", () => {
  let ana = "";
  let rhythm: Rhythm;

  beforeAll(async () => {
    await server.reset();
    ana = await signUp("ana@example.com");
    clock.now = "2026-11-23T10:00:00.000Z";
    const losartana = await create(ana, "Losartana", ["08:00", "20:00"], "2026-11-23");
    const missedOn = ["2026-11-23", "2026-11-30", "2026-12-01"];
    await liveThrough(ana, "2026-11-23", "2026-12-04", (date) => {
      if (missedOn.includes(date)) return [];
      if (date === "2026-11-29") return [[losartana, "08:00"]];
      return [
        [losartana, "08:00"],
        [losartana, "20:00"],
      ];
    });
    rhythm = await json<Rhythm>(await call(ana, "GET", "/rhythm"));
  });

  test("the current streak is achievements' streak, and the longest run is kept", async () => {
    const achievements = await json<Achievements>(await call(ana, "GET", "/achievements"));
    expect(rhythm.today).toBe("2026-12-04");
    expect(rhythm.streak).toEqual({ current: 3, longest: 5 });
    expect(achievements.progress.onTimeStreak.current).toBe(rhythm.streak.current);
  });

  test("the on-time share and the total taken count every settled dose since the first", () => {
    expect(rhythm.takenTotal).toBe(17);
    expect(rhythm.onTimePercent).toBe(Math.round((17 / 24) * 100));
  });

  test("each of the last 84 days is shaded by how complete it was", () => {
    expect(rhythm.calendar).toHaveLength(84);
    expect(rhythm.calendar.at(-1)?.date).toBe("2026-12-04");
    const day = (date: string) => rhythm.calendar.find((found) => found.date === date);
    expect(day("2026-11-22")).toEqual({
      date: "2026-11-22",
      due: 0,
      taken: 0,
      completeness: "nothingDue",
    });
    expect(day("2026-11-23")).toMatchObject({ due: 2, taken: 0, completeness: "none" });
    expect(day("2026-11-24")).toMatchObject({ due: 2, taken: 2, completeness: "all" });
    expect(day("2026-11-29")).toMatchObject({ due: 2, taken: 1, completeness: "some" });
    expect(day("2026-12-01")).toMatchObject({ completeness: "none" });
  });

  test("an account with no medicine has an empty rhythm", async () => {
    const bia = await signUp("bia@example.com");
    const empty = await json<Rhythm>(await call(bia, "GET", "/rhythm"));
    expect(empty.streak).toEqual({ current: 0, longest: 0 });
    expect(empty.onTimePercent).toBeNull();
    expect(empty.takenTotal).toBe(0);
    expect(empty.calendar.every(({ completeness }) => completeness === "nothingDue")).toBe(true);
    expect(empty.months.byMedicine).toEqual([]);
  });
});

describe("RHY-2: this month against the same days of last month", () => {
  test("the difference shows only when last month had at least 10 doses", async () => {
    await server.reset();
    clock.now = "2026-11-01T10:00:00.000Z";
    const ana = await signUp("ana@example.com");
    const losartana = await create(ana, "Losartana", ["08:00"], "2026-11-01");
    await liveThrough(ana, "2026-11-01", "2026-11-10", () => [[losartana, "08:00"]]);
    clock.now = "2026-11-12T10:00:00.000Z";
    const dipirona = await create(ana, "Dipirona", ["09:00"], "2026-11-12");
    await liveThrough(ana, "2026-11-12", "2026-12-20", (date) => {
      const taken: [string, string][] = [];
      if (date <= "2026-11-20" || date >= "2026-12-01") taken.push([dipirona, "09:00"]);
      if (date >= "2026-12-03") taken.push([losartana, "08:00"]);
      return taken;
    });

    const rhythm = await json<Rhythm>(await call(ana, "GET", "/rhythm"));

    expect(rhythm.months.thisMonth).toEqual({ fromDate: "2026-12-01", toDate: "2026-12-20" });
    expect(rhythm.months.lastMonth).toEqual({ fromDate: "2026-11-01", toDate: "2026-11-20" });
    expect(rhythm.months.byMedicine).toEqual([
      expect.objectContaining({ medicineId: dipirona, onTimePercent: 100, difference: null }),
      expect.objectContaining({ medicineId: losartana, onTimePercent: 90, difference: 40 }),
    ]);
  });

  test("last month's same days stop at its last day", async () => {
    await server.reset();
    const ana = await signUp("ana@example.com");
    clock.now = "2026-03-31T23:00:00.000Z";
    const rhythm = await json<Rhythm>(await call(ana, "GET", "/rhythm"));
    expect(rhythm.months.lastMonth).toEqual({ fromDate: "2026-02-01", toDate: "2026-02-28" });
  });
});
