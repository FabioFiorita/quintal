import type { Dose } from "@capshug/contracts";
import { expect, test } from "vitest";
import { takeCheck } from "./take-check.ts";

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
  expect(takeCheck(morning, next, "2026-12-04T08:00:00.000Z")).toBe("early");
  expect(takeCheck(morning, next, "2026-12-04T09:29:00.000Z")).toBe("early");
  expect(takeCheck(morning, next, "2026-12-04T09:30:00.000Z")).toBe("take");
});

test("TOD-7: every 8 hours, 7 h 30 min late offers the next dose, and 7 h late doesn't", () => {
  expect(takeCheck(everyEightHours, sixteen, "2026-12-04T15:30:00.000Z")).toBe("veryLate");
  expect(takeCheck(everyEightHours, sixteen, "2026-12-04T15:12:00.000Z")).toBe("veryLate");
  expect(takeCheck(everyEightHours, sixteen, "2026-12-04T15:00:00.000Z")).toBe("take");
});

test("TOD-7: every day, 22 hours late offers the next dose at the same time", () => {
  expect(takeCheck(yesterdayAtEight, "2026-12-04T08:00:00.000Z", sixTheNextMorning)).toBe(
    "veryLate",
  );
});

test("TOD-7: every week or every 2 days, the morning after takes straight away", () => {
  expect(takeCheck(yesterdayAtEight, "2026-12-10T08:00:00.000Z", sixTheNextMorning)).toBe("take");
  expect(takeCheck(yesterdayAtEight, "2026-12-05T08:00:00.000Z", sixTheNextMorning)).toBe("take");
});

test("with no next dose, such as a course that ends, it takes straight away", () => {
  expect(takeCheck(yesterdayAtEight, null, sixTheNextMorning)).toBe("take");
});

test("on time and an as-needed dose take straight away", () => {
  expect(takeCheck(everyEightHours, sixteen, "2026-12-04T08:10:00.000Z")).toBe("take");
  expect(takeCheck(dose("2026-12-04T08:00:00.000Z", null), null, "2026-12-05T07:00:00.000Z")).toBe(
    "take",
  );
});
