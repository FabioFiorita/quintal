import type { Dose } from "@capshug/contracts";
import { expect, test } from "vitest";
import { takeCheck } from "./take-check.ts";

const kind = (...args: Parameters<typeof takeCheck>) => takeCheck(...args).kind;

function dose(dueAt: string, missedAt: string | null): Dose {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    medicineId: "00000000-0000-4000-8000-0000000000aa",
    scheduleId: "00000000-0000-4000-8000-0000000000bb",
    label: null,
    localDue: dueAt.slice(0, 16),
    dueAt,
    amount: 1,
    status: "pending",
    missedAt,
    takenAt: null,
    timing: null,
    snoozedUntil: null,
    source: "schedule",
    version: 1,
  };
}

const everyEightHours = dose("2026-12-04T08:00:00.000Z", "2026-12-04T16:00:00.000Z");
const sixteen = "2026-12-04T16:00:00.000Z";
const yesterdayAtEight = dose("2026-12-03T08:00:00.000Z", "2026-12-04T08:00:00.000Z");
const sixTheNextMorning = "2026-12-04T06:00:00.000Z";

test("TOD-6: more than 30 minutes early asks first, and 30 minutes early doesn't", () => {
  const morning = dose("2026-12-04T10:00:00.000Z", "2026-12-04T18:00:00.000Z");
  const next = "2026-12-04T18:00:00.000Z";
  expect(kind(morning, next, "2026-12-04T08:00:00.000Z")).toBe("early");
  expect(kind(morning, next, "2026-12-04T09:29:00.000Z")).toBe("early");
  expect(kind(morning, next, "2026-12-04T09:30:00.000Z")).toBe("take");
});

test("TOD-7: every 8 hours, 7 h 30 min late offers the next dose, and 7 h late doesn't", () => {
  expect(kind(everyEightHours, sixteen, "2026-12-04T15:30:00.000Z")).toBe("veryLate");
  expect(kind(everyEightHours, sixteen, "2026-12-04T15:12:00.000Z")).toBe("veryLate");
  expect(kind(everyEightHours, sixteen, "2026-12-04T15:00:00.000Z")).toBe("take");
});

test("TOD-7: every day, 22 hours late offers the next dose at the same time", () => {
  expect(kind(yesterdayAtEight, "2026-12-04T08:00:00.000Z", sixTheNextMorning)).toBe("veryLate");
});

test("TOD-7: every week or every 2 days, the morning after takes straight away", () => {
  expect(kind(yesterdayAtEight, "2026-12-10T08:00:00.000Z", sixTheNextMorning)).toBe("take");
  expect(kind(yesterdayAtEight, "2026-12-05T08:00:00.000Z", sixTheNextMorning)).toBe("take");
});

test("TOD-7: two daily schedules, yesterday's 08:00 dose shortly before today's 07:00 offers the 07:00 dose", () => {
  expect(
    takeCheck(yesterdayAtEight, "2026-12-04T07:00:00.000Z", "2026-12-04T06:10:00.000Z"),
  ).toEqual({ kind: "veryLate", nextDoseAt: "2026-12-04T07:00:00.000Z" });
});

test("TOD-7: a medicines list loaded before the dose was due still offers the next dose", () => {
  const eightAndTwenty = dose("2026-12-04T08:00:00.000Z", "2026-12-04T20:00:00.000Z");
  expect(takeCheck(eightAndTwenty, "2026-12-04T08:00:00.000Z", "2026-12-04T19:30:00.000Z")).toEqual(
    { kind: "veryLate", nextDoseAt: "2026-12-04T20:00:00.000Z" },
  );
});

test("with no next dose, such as a course that ends, it takes straight away", () => {
  expect(kind(yesterdayAtEight, null, sixTheNextMorning)).toBe("take");
});

test("on time and an as-needed dose take straight away", () => {
  expect(kind(everyEightHours, sixteen, "2026-12-04T08:10:00.000Z")).toBe("take");
  expect(kind(dose("2026-12-04T08:00:00.000Z", null), null, "2026-12-05T07:00:00.000Z")).toBe(
    "take",
  );
});

test("after the last dose, taking late resets the interval even with a stale next time", () => {
  expect(
    kind(everyEightHours, everyEightHours.dueAt, "2026-12-04T15:30:00.000Z", "after_last"),
  ).toBe("take");
});
