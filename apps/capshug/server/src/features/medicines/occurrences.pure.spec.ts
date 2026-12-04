import { expect, test } from "vitest";
import { nextOccurrence, occurrencesBetween, type ScheduleRule } from "./occurrences.pure.ts";

const saoPaulo = "America/Sao_Paulo";

function daily(times: { time: string; amount: number }[], startsOn = "2026-12-01") {
  return {
    kind: "times",
    startsOn,
    times,
    every: 1,
    unit: "day",
    weekdays: null,
    cycle: null,
  } satisfies ScheduleRule;
}

function days(rule: ScheduleRule, from: string, to: string, timeZone = saoPaulo) {
  return occurrencesBetween(rule, timeZone, `${from}T00:00:00-03:00`, `${to}T00:00:00-03:00`).map(
    ({ at }) => at,
  );
}

test("SCH-1: a daily 08:00 falls at 08:00 local on each of the next 3 days", () => {
  expect(days(daily([{ time: "08:00", amount: 1 }]), "2026-12-04", "2026-12-07")).toEqual([
    "2026-12-04T11:00:00.000Z",
    "2026-12-05T11:00:00.000Z",
    "2026-12-06T11:00:00.000Z",
  ]);
});

test("SCH-3: each time keeps its own amount", () => {
  const rule = daily([
    { time: "08:00", amount: 1 },
    { time: "20:00", amount: 2 },
  ]);
  expect(
    occurrencesBetween(rule, saoPaulo, "2026-12-04T00:00:00-03:00", "2026-12-05T00:00:00-03:00"),
  ).toEqual([
    { at: "2026-12-04T11:00:00.000Z", time: "08:00", amount: 1 },
    { at: "2026-12-04T23:00:00.000Z", time: "20:00", amount: 2 },
  ]);
});

test("SCH-4: every 8 hours from 06:00 gives 06:00, 14:00 and 22:00", () => {
  const rule = {
    kind: "interval",
    startsOn: "2026-12-01",
    everyHours: 8,
    first: { time: "06:00", amount: 1 },
  } satisfies ScheduleRule;
  expect(
    occurrencesBetween(
      rule,
      saoPaulo,
      "2026-12-04T00:00:00-03:00",
      "2026-12-05T00:00:00-03:00",
    ).map(({ time }) => time),
  ).toEqual(["06:00", "14:00", "22:00"]);
});

test("SCH-5: every 10 days from 1 Dec falls on 11 Dec and 21 Dec", () => {
  const rule = { ...daily([{ time: "09:00", amount: 1 }]), every: 10 };
  expect(days(rule, "2026-12-02", "2026-12-31")).toEqual([
    "2026-12-11T12:00:00.000Z",
    "2026-12-21T12:00:00.000Z",
  ]);
});

test("SCH-6: every 2 weeks from a Monday falls on every other Monday", () => {
  const rule = {
    ...daily([{ time: "09:00", amount: 1 }], "2026-11-30"),
    every: 2,
    unit: "week" as const,
  };
  expect(days(rule, "2026-11-30", "2027-01-01")).toEqual([
    "2026-11-30T12:00:00.000Z",
    "2026-12-14T12:00:00.000Z",
    "2026-12-28T12:00:00.000Z",
  ]);
});

test("SCH-7: monthly from 31 Jan falls on the last day of February, then 31 Mar", () => {
  const rule = { ...daily([{ time: "09:00", amount: 1 }], "2027-01-31"), unit: "month" as const };
  expect(days(rule, "2027-02-01", "2027-04-01")).toEqual([
    "2027-02-28T12:00:00.000Z",
    "2027-03-31T12:00:00.000Z",
  ]);
});

test("SCH-7: yearly from 29 Feb falls on 28 Feb in a year without it", () => {
  const rule = { ...daily([{ time: "09:00", amount: 1 }], "2028-02-29"), unit: "year" as const };
  expect(days(rule, "2029-01-01", "2029-12-31")).toEqual(["2029-02-28T12:00:00.000Z"]);
});

test("SCH-8: Monday, Wednesday and Friday at 09:00 skip Tuesday", () => {
  const rule = {
    ...daily([{ time: "09:00", amount: 1 }], "2026-11-30"),
    unit: "week" as const,
    weekdays: [1, 3, 5],
  };
  expect(days(rule, "2026-11-30", "2026-12-07")).toEqual([
    "2026-11-30T12:00:00.000Z",
    "2026-12-02T12:00:00.000Z",
    "2026-12-04T12:00:00.000Z",
  ]);
});

test("SCH-9: 21 days on and 7 off from 1 Dec stops on 22 Dec and starts again on 29 Dec", () => {
  const rule = { ...daily([{ time: "09:00", amount: 1 }]), cycle: { onDays: 21, offDays: 7 } };
  const dates = days(rule, "2026-12-01", "2027-01-01").map((at) => at.slice(0, 10));
  expect(dates).toHaveLength(21 + 3);
  expect(dates.at(20)).toBe("2026-12-21");
  expect(dates).not.toContain("2026-12-22");
  expect(dates).not.toContain("2026-12-28");
  expect(dates.at(21)).toBe("2026-12-29");
});

test("SCH-10: every 6 hours after the last dose; taken at 09:10, the next is due at 15:10", () => {
  const rule = {
    kind: "after_last",
    startsOn: "2026-12-01",
    everyHours: 6,
    first: { time: "08:00", amount: 1 },
  } satisfies ScheduleRule;
  expect(
    nextOccurrence(rule, saoPaulo, "2026-12-04T09:10:00-03:00", "2026-12-04T12:10:00.000Z"),
  ).toEqual({ at: "2026-12-04T18:10:00.000Z", time: "15:10", amount: 1 });
});

test("SCH-10: with nothing taken yet, the first dose stays due", () => {
  const rule = {
    kind: "after_last",
    startsOn: "2026-12-01",
    everyHours: 6,
    first: { time: "08:00", amount: 1 },
  } satisfies ScheduleRule;
  expect(nextOccurrence(rule, saoPaulo, "2026-12-04T09:10:00-03:00")?.at).toBe(
    "2026-12-01T11:00:00.000Z",
  );
});

test("SCH-11: an as-needed schedule has no due doses", () => {
  const rule = { kind: "as_needed", startsOn: "2026-12-01" } satisfies ScheduleRule;
  expect(nextOccurrence(rule, saoPaulo, "2026-12-04T09:10:00-03:00")).toBeNull();
});

test("SCH-13: nothing falls before the start date", () => {
  const rule = daily([{ time: "08:00", amount: 1 }], "2026-12-05");
  expect(days(rule, "2026-12-04", "2026-12-06")).toEqual(["2026-12-05T11:00:00.000Z"]);
  expect(nextOccurrence(rule, saoPaulo, "2026-12-01T00:00:00Z")?.at).toBe(
    "2026-12-05T11:00:00.000Z",
  );
});

test("SCH-14: 08:00 in New York stays 08:00 local across the 8 Mar 2026 change", () => {
  const rule = daily([{ time: "08:00", amount: 1 }], "2026-03-01");
  expect(
    occurrencesBetween(
      rule,
      "America/New_York",
      "2026-03-07T00:00:00Z",
      "2026-03-09T23:00:00Z",
    ).map(({ at }) => at),
  ).toEqual(["2026-03-07T13:00:00.000Z", "2026-03-08T12:00:00.000Z", "2026-03-09T12:00:00.000Z"]);
});

test("a time the clock skips moves forward by the gap, and a repeated time comes once", () => {
  const skipped = daily([{ time: "02:30", amount: 1 }], "2026-03-08");
  expect(
    occurrencesBetween(skipped, "America/New_York", "2026-03-08T00:00:00Z", "2026-03-09T00:00:00Z"),
  ).toEqual([{ at: "2026-03-08T07:30:00.000Z", time: "02:30", amount: 1 }]);
  const repeated = daily([{ time: "01:30", amount: 1 }], "2026-11-01");
  expect(
    occurrencesBetween(
      repeated,
      "America/New_York",
      "2026-11-01T00:00:00Z",
      "2026-11-02T00:00:00Z",
    ),
  ).toEqual([{ at: "2026-11-01T05:30:00.000Z", time: "01:30", amount: 1 }]);
});

test("SCH-15: the same 08:00 follows the person's new zone", () => {
  const rule = daily([{ time: "08:00", amount: 1 }]);
  expect(nextOccurrence(rule, "Europe/Lisbon", "2026-12-04T12:00:00Z")?.at).toBe(
    "2026-12-05T08:00:00.000Z",
  );
});

test("the next yearly dose is found a year ahead", () => {
  const rule = { ...daily([{ time: "09:00", amount: 1 }], "2026-01-10"), unit: "year" as const };
  expect(nextOccurrence(rule, saoPaulo, "2026-12-04T00:00:00Z")?.at).toBe(
    "2027-01-10T12:00:00.000Z",
  );
});
