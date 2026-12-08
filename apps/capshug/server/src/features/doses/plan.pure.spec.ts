import { doseTiming } from "@capshug/contracts";
import { expect, test } from "vitest";
import type { ScheduleRule } from "../medicines/occurrences.pure.ts";
import {
  missedAfter,
  planDoses,
  todaysMove,
  type DoseRecord,
  type TodaysMove,
  type PlanInput,
  type PlanRevision,
} from "./plan.pure.ts";
import { doseState } from "./status.pure.ts";

const saoPaulo = "America/Sao_Paulo";
const newYork = "America/New_York";
const windows = { lateAfterMinutes: 30, earlyBeforeMinutes: 30 };

function daily(times: string[], startsOn = "2026-12-01"): Extract<ScheduleRule, { kind: "times" }> {
  return {
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
    weekdays: null,
    cycle: null,
  };
}

function revision(id: string, rule: ScheduleRule, effectiveFrom = "2026-12-01T00:00:00.000Z") {
  return { id, seriesId: "series", rule, effectiveFrom } satisfies PlanRevision;
}

function input(overrides: Partial<PlanInput>): PlanInput {
  return {
    timeZone: saoPaulo,
    now: "2026-12-04T13:00:00.000Z",
    from: "2026-12-04T03:00:00.000Z",
    until: "2026-12-07T13:00:00.000Z",
    revisions: [],
    rules: {},
    doses: [],
    anchors: {},
    stops: { archived: false, finished: false, courseEndsAt: null, pause: null },
    ...overrides,
  };
}

function dose(overrides: Partial<DoseRecord>): DoseRecord {
  return {
    id: crypto.randomUUID(),
    medicineId: "medicine",
    scheduleId: "r1",
    seriesId: "series",
    label: null,
    localDue: "2026-12-04T08:00",
    dueAt: "2026-12-04T11:00:00.000Z",
    amount: 1,
    status: "pending",
    takenAt: null,
    source: "schedule",
    missedAfter: "2026-12-05T11:00:00.000Z",
    snoozedUntil: null,
    version: 1,
    ...overrides,
  };
}

const dues = (plan: { localDue: string }[]) => plan.map(({ localDue }) => localDue);

test("SCH-1: 08:00 every day plans the day's dose and the next 3 days", () => {
  const plan = planDoses(
    input({ now: "2026-12-04T10:00:00.000Z", revisions: [revision("r1", daily(["08:00"]))] }),
  );
  expect(dues(plan.insert)).toEqual([
    "2026-12-04T08:00",
    "2026-12-05T08:00",
    "2026-12-06T08:00",
    "2026-12-07T08:00",
  ]);
  expect(plan.insert[0]).toMatchObject({
    dueAt: "2026-12-04T11:00:00.000Z",
    missedAfter: "2026-12-05T11:00:00.000Z",
    scheduleId: "r1",
    seriesId: "series",
  });
  expect(plan.remove).toEqual([]);
});

test("doses already planned are kept, and a plan with nothing new changes nothing", () => {
  const first = planDoses(input({ revisions: [revision("r1", daily(["08:00"]))] }));
  const doses = first.insert.map((planned) =>
    dose({ localDue: planned.localDue, dueAt: planned.dueAt, missedAfter: planned.missedAfter }),
  );
  const again = planDoses(input({ revisions: [revision("r1", daily(["08:00"]))], doses }));
  expect(again.insert).toEqual([]);
  expect(again.remove).toEqual([]);
  expect(again.wanted.map(({ existing }) => existing?.id)).toEqual(doses.map(({ id }) => id));
});

test("a revision plans nothing before it took effect", () => {
  const plan = planDoses(
    input({
      revisions: [revision("r1", daily(["08:00", "20:00"]), "2026-12-04T13:00:00.000Z")],
    }),
  );
  expect(dues(plan.insert).slice(0, 2)).toEqual(["2026-12-04T20:00", "2026-12-05T08:00"]);
});

test("SCH-14: 08:00 in New York stays 08:00 on both sides of the 8 Mar 2026 change", () => {
  const plan = planDoses(
    input({
      timeZone: newYork,
      now: "2026-03-06T15:00:00.000Z",
      from: "2026-03-06T05:00:00.000Z",
      until: "2026-03-10T15:00:00.000Z",
      revisions: [revision("r1", daily(["08:00"], "2026-03-01"), "2026-03-01T00:00:00.000Z")],
    }),
  );
  expect(plan.insert.map(({ localDue, dueAt }) => [localDue, dueAt])).toEqual([
    ["2026-03-06T08:00", "2026-03-06T13:00:00.000Z"],
    ["2026-03-07T08:00", "2026-03-07T13:00:00.000Z"],
    ["2026-03-08T08:00", "2026-03-08T12:00:00.000Z"],
    ["2026-03-09T08:00", "2026-03-09T12:00:00.000Z"],
    ["2026-03-10T08:00", "2026-03-10T12:00:00.000Z"],
  ]);
});

test("a time the spring change skips is due when the clock jumps, and keeps its slot", () => {
  const plan = planDoses(
    input({
      timeZone: newYork,
      now: "2026-03-07T12:00:00.000Z",
      from: "2026-03-07T05:00:00.000Z",
      until: "2026-03-09T12:00:00.000Z",
      revisions: [revision("r1", daily(["02:30"], "2026-03-01"), "2026-03-01T00:00:00.000Z")],
    }),
  );
  expect(plan.insert.map(({ localDue, dueAt }) => [localDue, dueAt])).toEqual([
    ["2026-03-07T02:30", "2026-03-07T07:30:00.000Z"],
    ["2026-03-08T02:30", "2026-03-08T07:30:00.000Z"],
    ["2026-03-09T02:30", "2026-03-09T06:30:00.000Z"],
  ]);
});

test("ADD-10: moving 08:00 to 09:00 after taking today's 08:00 adds no second dose today", () => {
  const taken = dose({
    scheduleId: "r1",
    status: "taken",
    takenAt: "2026-12-04T11:05:00.000Z",
  });
  const tomorrowOld = dose({
    scheduleId: "r1",
    localDue: "2026-12-05T08:00",
    dueAt: "2026-12-05T11:00:00.000Z",
  });
  const plan = planDoses(
    input({
      now: "2026-12-04T11:30:00.000Z",
      revisions: [revision("r2", daily(["09:00"]), "2026-12-04T11:30:00.000Z")],
      rules: { r1: daily(["08:00"]), r2: daily(["09:00"]) },
      doses: [taken, tomorrowOld],
    }),
  );
  expect(dues(plan.insert)).toEqual(["2026-12-05T09:00", "2026-12-06T09:00", "2026-12-07T09:00"]);
  expect(plan.remove).toEqual([tomorrowOld.id]);
});

test.each([
  ["skipped", { status: "skipped" }],
  ["missed", { status: "missed" }],
  ["still open", { status: "pending" }],
] as const)("ADD-10: a %s 08:00 also keeps a moved 09:00 from coming today", (_, left) => {
  const plan = planDoses(
    input({
      now: "2026-12-04T11:30:00.000Z",
      revisions: [revision("r2", daily(["09:00"]), "2026-12-04T11:30:00.000Z")],
      rules: { r1: daily(["08:00"]) },
      doses: [dose({ scheduleId: "r1", ...left })],
    }),
  );
  expect(dues(plan.insert)[0]).toBe("2026-12-05T09:00");
  expect(plan.remove).toEqual([]);
});

test("ADD-10: an 08:00 not yet due gives way to the moved 09:00 the same day", () => {
  const upcoming = dose({ scheduleId: "r1" });
  const plan = planDoses(
    input({
      now: "2026-12-04T10:30:00.000Z",
      revisions: [revision("r2", daily(["09:00"]), "2026-12-04T10:30:00.000Z")],
      rules: { r1: daily(["08:00"]) },
      doses: [upcoming],
    }),
  );
  expect(dues(plan.insert)[0]).toBe("2026-12-04T09:00");
  expect(plan.remove).toEqual([upcoming.id]);
});

test("ADD-10: an earlier dose uses up the slot at its own position, not the day's first", () => {
  const eveningTakenEarly = dose({
    scheduleId: "r1",
    localDue: "2026-12-04T20:00",
    dueAt: "2026-12-04T23:00:00.000Z",
    status: "taken",
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  const plan = planDoses(
    input({
      now: "2026-12-04T10:30:00.000Z",
      revisions: [revision("r2", daily(["09:00", "21:00"]), "2026-12-04T10:30:00.000Z")],
      rules: { r1: daily(["08:00", "20:00"]) },
      doses: [eveningTakenEarly],
    }),
  );
  expect(dues(plan.insert).slice(0, 3)).toEqual([
    "2026-12-04T09:00",
    "2026-12-05T09:00",
    "2026-12-05T21:00",
  ]);
  expect(dues(plan.wanted)).not.toContain("2026-12-04T21:00");

  const morning = planDoses(
    input({
      now: "2026-12-04T10:30:00.000Z",
      revisions: [revision("r2", daily(["09:00", "21:00"]), "2026-12-04T10:30:00.000Z")],
      rules: { r1: daily(["08:00", "20:00"]) },
      doses: [{ ...eveningTakenEarly, localDue: "2026-12-04T08:00" }],
    }),
  );
  expect(dues(morning.insert)[0]).toBe("2026-12-04T21:00");
});

test("an edit replaces future pending doses and leaves taken, skipped and missed ones", () => {
  const old = (localDue: string, status: DoseRecord["status"], dueAt: string) =>
    dose({ scheduleId: "r1", localDue, status, dueAt });
  const doses = [
    old("2026-12-03T08:00", "missed", "2026-12-03T11:00:00.000Z"),
    old("2026-12-04T08:00", "skipped", "2026-12-04T11:00:00.000Z"),
    old("2026-12-05T08:00", "pending", "2026-12-05T11:00:00.000Z"),
    old("2026-12-06T08:00", "pending", "2026-12-06T11:00:00.000Z"),
  ];
  const plan = planDoses(
    input({
      revisions: [
        revision(
          "r2",
          { ...daily(["08:00"]), times: [{ time: "08:00", amount: 2 }] },
          "2026-12-04T13:00:00.000Z",
        ),
      ],
      rules: { r1: daily(["08:00"]) },
      doses,
    }),
  );
  expect(plan.remove).toEqual([doses[2]?.id, doses[3]?.id]);
  expect(plan.insert.map(({ localDue, amount }) => [localDue, amount])).toEqual([
    ["2026-12-05T08:00", 2],
    ["2026-12-06T08:00", 2],
    ["2026-12-07T08:00", 2],
  ]);
});

test("LIF-1: a pause until tomorrow 08:00 plans nothing before then", () => {
  const plan = planDoses(
    input({
      revisions: [revision("r1", daily(["08:00", "20:00"]))],
      stops: {
        archived: false,
        finished: false,
        courseEndsAt: null,
        pause: { startsAt: "2026-12-04T13:00:00.000Z", endsAt: "2026-12-05T11:00:00.000Z" },
      },
    }),
  );
  expect(dues(plan.insert).slice(0, 2)).toEqual(["2026-12-04T08:00", "2026-12-05T08:00"]);
});

test("archive, a finished course and an indefinite pause remove every future pending dose", () => {
  const upcoming = dose({ localDue: "2026-12-05T08:00", dueAt: "2026-12-05T11:00:00.000Z" });
  const stops = [
    { archived: true, finished: false, courseEndsAt: null, pause: null },
    { archived: false, finished: true, courseEndsAt: null, pause: null },
    {
      archived: false,
      finished: false,
      courseEndsAt: null,
      pause: { startsAt: "2026-12-04T12:00:00.000Z", endsAt: null },
    },
  ];
  for (const stop of stops) {
    const plan = planDoses(
      input({
        revisions: [revision("r1", daily(["08:00"]))],
        rules: { r1: daily(["08:00"]) },
        doses: [upcoming],
        stops: stop,
      }),
    );
    expect(plan.remove).toEqual([upcoming.id]);
    expect(plan.insert.filter(({ dueAt }) => dueAt >= "2026-12-04T13:00:00.000Z")).toEqual([]);
  }
});

test("LIF-5: a course ending today at 12:00 plans no dose after it", () => {
  const plan = planDoses(
    input({
      now: "2026-12-04T10:00:00.000Z",
      revisions: [revision("r1", daily(["08:00", "20:00"]))],
      stops: {
        archived: false,
        finished: false,
        courseEndsAt: "2026-12-04T15:00:00.000Z",
        pause: null,
      },
    }),
  );
  expect(dues(plan.insert)).toEqual(["2026-12-04T08:00"]);
});

test("SCH-10: every 6 hours after the last dose; taken at 09:10, the next is due at 15:10", () => {
  const rule: ScheduleRule = {
    kind: "after_last",
    startsOn: "2026-12-04",
    everyHours: 6,
    first: { time: "08:00", amount: 1 },
  };
  const plan = planDoses(
    input({
      now: "2026-12-04T12:10:00.000Z",
      revisions: [revision("r1", rule)],
      anchors: { series: "2026-12-04T12:10:00.000Z" },
    }),
  );
  expect(plan.insert.map(({ localDue, missedAfter: missed }) => [localDue, missed])).toEqual([
    ["2026-12-04T15:10", "2026-12-05T00:10:00.000Z"],
  ]);

  const first = planDoses(
    input({ now: "2026-12-04T10:00:00.000Z", revisions: [revision("r1", rule)] }),
  );
  expect(dues(first.insert)).toEqual(["2026-12-04T08:00"]);
});

test("an after-last dose not taken by the next one moves on from the missed time", () => {
  const rule: ScheduleRule = {
    kind: "after_last",
    startsOn: "2026-12-01",
    everyHours: 6,
    first: { time: "08:00", amount: 1 },
  };
  const plan = planDoses(
    input({
      now: "2026-12-04T13:00:00.000Z",
      revisions: [revision("r1", rule)],
      anchors: { series: "2026-12-03T12:10:00.000Z" },
    }),
  );
  expect(dues(plan.insert)).toEqual(["2026-12-04T09:10"]);
});

test("as-needed schedules plan no doses", () => {
  const plan = planDoses(
    input({ revisions: [revision("r1", { kind: "as_needed", startsOn: "2026-12-01" })] }),
  );
  expect(plan).toEqual({ wanted: [], insert: [], remove: [] });
});

test("TOD-10: a dose is missed once the next one of its schedule arrives, at most a day later", () => {
  expect(missedAfter(daily(["08:00", "20:00"]), saoPaulo, "2026-12-04T11:00:00.000Z")).toBe(
    "2026-12-04T23:00:00.000Z",
  );
  expect(missedAfter(daily(["08:00"]), saoPaulo, "2026-12-04T11:00:00.000Z")).toBe(
    "2026-12-05T11:00:00.000Z",
  );
  const weekly: ScheduleRule = { ...daily(["08:00"]), unit: "week" };
  expect(missedAfter(weekly, saoPaulo, "2026-12-01T11:00:00.000Z")).toBe(
    "2026-12-02T11:00:00.000Z",
  );
  expect(missedAfter(daily(["08:00"], "2026-10-01"), newYork, "2026-10-31T12:00:00.000Z")).toBe(
    "2026-11-01T13:00:00.000Z",
  );
});

test("TOD-10: pending at +10 minutes, late at +40, missed once the next dose arrives", () => {
  const due = dose({ dueAt: "2026-12-04T11:00:00.000Z", missedAfter: "2026-12-04T23:00:00.000Z" });
  expect(doseState(due, "2026-12-04T11:10:00.000Z", windows)).toBe("pending");
  expect(doseState(due, "2026-12-04T11:40:00.000Z", windows)).toBe("late");
  expect(doseState(due, "2026-12-04T23:00:00.000Z", windows)).toBe("missed");
});

test("a taken dose is on time within 30 minutes, early before that and late after", () => {
  const due = dose({});
  expect(doseTiming(due, "2026-12-04T09:00:00.000Z")).toBe("early");
  expect(doseTiming(due, "2026-12-04T10:45:00.000Z")).toBe("on_time");
  expect(doseTiming(due, "2026-12-04T11:30:00.000Z")).toBe("on_time");
  expect(doseTiming(due, "2026-12-04T11:31:00.000Z")).toBe("late");
  expect(doseTiming(due, null)).toBeNull();
  expect(doseTiming({ ...due, source: "as_needed" }, "2026-12-04T11:00:00.000Z")).toBeNull();
});

function weekly(weekdays: number[], time: string): ScheduleRule {
  return {
    kind: "times",
    startsOn: "2026-11-30",
    times: [{ time, amount: 1 }],
    every: 1,
    unit: "week",
    weekdays,
    cycle: null,
  };
}

const atEditTime = "2026-12-04T23:54:00.000Z";

const seriesStarted = { series: "2026-11-30T03:00:00.000Z" };

function replanWritesNothingToday(before: PlanInput, change: TodaysMove) {
  const moved = new Map(change.move.map(({ dose, to }) => [dose.id, to]));
  const doses = [
    ...before.doses
      .filter(({ id }) => !change.remove.includes(id))
      .map((existing) => {
        const to = moved.get(existing.id);
        if (!to) return existing;
        const { scheduleId, localDue, dueAt, amount, missedAfter } = to;
        return { ...existing, scheduleId, localDue, dueAt, amount, missedAfter };
      }),
    ...change.insert.map(({ scheduleId, seriesId, localDue, dueAt, amount, missedAfter }) =>
      dose({ scheduleId, seriesId, localDue, dueAt, amount, missedAfter }),
    ),
  ];
  const today = (localDue: string) => localDue.startsWith("2026-12-04");
  const replanned = planDoses({ ...before, doses });
  expect({
    insert: dues(replanned.insert).filter(today),
    remove: doses
      .filter(({ id, localDue }) => replanned.remove.includes(id) && today(localDue))
      .map(({ localDue }) => localDue),
  }).toEqual({ insert: [], remove: [] });
}

function moveToday(before: PlanInput, changed: PlanRevision, started = seriesStarted) {
  const change = todaysMove(before, [changed], started);
  replanWritesNothingToday(before, change);
  return change;
}

function edited(
  from: ScheduleRule,
  to: ScheduleRule,
  doses: DoseRecord[],
  { now = atEditTime, started = seriesStarted } = {},
) {
  const changed = revision("r2", to, now);
  return moveToday(
    input({ now, revisions: [changed], rules: { r1: from, r2: to }, doses }),
    changed,
    started,
  );
}

const evening = (overrides: Partial<DoseRecord> = {}) =>
  dose({
    localDue: "2026-12-04T18:30",
    dueAt: "2026-12-04T21:30:00.000Z",
    missedAfter: "2026-12-05T21:30:00.000Z",
    ...overrides,
  });

const moves = (change: ReturnType<typeof todaysMove>) =>
  change.move.map(({ dose, to }) => [dose.localDue, to.localDue, to.dueAt, to.missedAfter]);

test("a time moved earlier today takes today's open dose with it, late but not missed", () => {
  const open = evening();
  const change = edited(daily(["18:30"]), daily(["12:30"]), [open]);
  expect(moves(change)).toEqual([
    [
      "2026-12-04T18:30",
      "2026-12-04T12:30",
      "2026-12-04T15:30:00.000Z",
      "2026-12-05T15:30:00.000Z",
    ],
  ]);
  expect(change.move[0]?.dose.id).toBe(open.id);
  expect(change.move[0]?.to.scheduleId).toBe("r2");
  expect([change.insert, change.remove]).toEqual([[], []]);
  expect(doseState({ ...open, ...change.move[0]!.to }, atEditTime, windows)).toBe("late");
});

test("a time moved to early morning is late until the same time tomorrow, not missed", () => {
  const change = edited(daily(["18:30"]), daily(["06:00"]), [evening()]);
  expect(moves(change)).toEqual([
    [
      "2026-12-04T18:30",
      "2026-12-04T06:00",
      "2026-12-04T09:00:00.000Z",
      "2026-12-05T09:00:00.000Z",
    ],
  ]);
});

test("a time moved later today takes today's overdue dose to the new time", () => {
  const change = edited(daily(["18:30"]), daily(["22:00"]), [evening()]);
  expect(moves(change)).toEqual([
    [
      "2026-12-04T18:30",
      "2026-12-04T22:00",
      "2026-12-05T01:00:00.000Z",
      "2026-12-06T01:00:00.000Z",
    ],
  ]);
});

test.each(["taken", "skipped"] as const)(
  "today's %s dose stays as it was, and no second dose is made for today",
  (status) => {
    const change = edited(daily(["18:30"]), daily(["12:30"]), [evening({ status })]);
    expect(change).toEqual({ move: [], insert: [], remove: [] });
  },
);

test("a dose already missed before the edit takes its new time too, and its slot isn't made again", () => {
  const missed = dose({ missedAfter: "2026-12-04T21:30:00.000Z" });
  const change = edited(daily(["08:00", "18:30"]), daily(["07:00", "19:00"]), [missed, evening()]);
  expect(moves(change).map(([from, to]) => [from, to])).toEqual([
    ["2026-12-04T08:00", "2026-12-04T07:00"],
    ["2026-12-04T18:30", "2026-12-04T19:00"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("two times becoming one: the taken slot isn't made again, and the open dose goes", () => {
  const open = evening();
  const change = edited(daily(["08:00", "18:30"]), daily(["12:30"]), [
    dose({ status: "taken", takenAt: "2026-12-04T11:00:00.000Z" }),
    open,
  ]);
  expect(change).toEqual({ move: [], insert: [], remove: [open.id] });
});

test("18:30 open, changed to 08:00 and 12:30 at 20:54: the dose is at 08:00, missed, and a late 12:30 is added", () => {
  const open = evening();
  const change = edited(daily(["18:30"]), daily(["08:00", "12:30"]), [open]);
  expect(change.move.map(({ dose, to }) => [dose.id, to.localDue])).toEqual([
    [open.id, "2026-12-04T08:00"],
  ]);
  expect(doseState({ ...open, ...change.move[0]!.to }, atEditTime, windows)).toBe("missed");
  expect(dues(change.insert)).toEqual(["2026-12-04T12:30"]);
  expect(change.remove).toEqual([]);
});

test("08:00 taken, 12:00 open, changed to 12:00 and 16:00 at 09:00: the open dose moves to 16:00", () => {
  const open = dose({
    localDue: "2026-12-04T12:00",
    dueAt: "2026-12-04T15:00:00.000Z",
    missedAfter: "2026-12-05T11:00:00.000Z",
  });
  const change = edited(
    daily(["08:00", "12:00"]),
    daily(["12:00", "16:00"]),
    [dose({ status: "taken", takenAt: "2026-12-04T11:05:00.000Z" }), open],
    { now: "2026-12-04T12:00:00.000Z" },
  );
  expect(change.move.map(({ dose, to }) => [dose.id, to.localDue])).toEqual([
    [open.id, "2026-12-04T16:00"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("08:00, 12:00 and 20:00 changed to 08:00, 14:00 and 20:00: only the second dose changes time", () => {
  const change = edited(
    daily(["08:00", "12:00", "20:00"]),
    daily(["08:00", "14:00", "20:00"]),
    [
      dose({ missedAfter: "2026-12-04T15:00:00.000Z" }),
      dose({ localDue: "2026-12-04T12:00", dueAt: "2026-12-04T15:00:00.000Z" }),
      dose({ localDue: "2026-12-04T20:00", dueAt: "2026-12-04T23:00:00.000Z" }),
    ],
    { now: "2026-12-04T12:00:00.000Z" },
  );
  expect(change.move.map(({ dose, to }) => [dose.localDue, to.localDue])).toEqual([
    ["2026-12-04T08:00", "2026-12-04T08:00"],
    ["2026-12-04T12:00", "2026-12-04T14:00"],
    ["2026-12-04T20:00", "2026-12-04T20:00"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("08:00 taken, 20:00 open, changed to 20:00 and 22:00: the open dose moves to 22:00", () => {
  const open = dose({ localDue: "2026-12-04T20:00", dueAt: "2026-12-04T23:00:00.000Z" });
  const change = edited(
    daily(["08:00", "20:00"]),
    daily(["20:00", "22:00"]),
    [dose({ status: "taken", takenAt: "2026-12-04T11:05:00.000Z" }), open],
    { now: "2026-12-04T16:00:00.000Z" },
  );
  expect(change.move.map(({ dose, to }) => [dose.id, to.localDue])).toEqual([
    [open.id, "2026-12-04T22:00"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("08:00 open and 12:00 taken, changed to 12:00 and 16:00 at 11:00: 08:00 stays, the taken dose keeps 12:00", () => {
  const change = edited(
    daily(["08:00", "12:00"]),
    daily(["12:00", "16:00"]),
    [
      dose({ missedAfter: "2026-12-04T15:00:00.000Z" }),
      dose({
        localDue: "2026-12-04T12:00",
        dueAt: "2026-12-04T15:00:00.000Z",
        status: "taken",
        takenAt: "2026-12-04T13:50:00.000Z",
      }),
    ],
    { now: "2026-12-04T14:00:00.000Z" },
  );
  expect(change).toEqual({ move: [], insert: [], remove: [] });
});

test("08:00 and 20:00 open at 13:00, changed to 07:00 and 12:00: 07:00 reads missed, 12:00 late, same doses", () => {
  const eight = dose({ missedAfter: "2026-12-04T23:00:00.000Z" });
  const twenty = dose({ localDue: "2026-12-04T20:00", dueAt: "2026-12-04T23:00:00.000Z" });
  const now = "2026-12-04T16:00:00.000Z";
  const change = edited(daily(["08:00", "20:00"]), daily(["07:00", "12:00"]), [eight, twenty], {
    now,
  });
  expect(
    change.move.map(({ dose, to }) => [
      dose.id,
      to.localDue,
      doseState({ ...dose, ...to }, now, windows),
    ]),
  ).toEqual([
    [eight.id, "2026-12-04T07:00", "missed"],
    [twenty.id, "2026-12-04T12:00", "late"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("14:00 and 20:00 open at 13:00, changed to 07:00 and 12:00: both doses stay, 07:00 missed and 12:00 late", () => {
  const two = dose({ localDue: "2026-12-04T14:00", dueAt: "2026-12-04T17:00:00.000Z" });
  const twenty = dose({ localDue: "2026-12-04T20:00", dueAt: "2026-12-04T23:00:00.000Z" });
  const now = "2026-12-04T16:00:00.000Z";
  const change = edited(daily(["14:00", "20:00"]), daily(["07:00", "12:00"]), [two, twenty], {
    now,
  });
  expect(
    change.move.map(({ dose, to }) => [
      dose.id,
      to.localDue,
      doseState({ ...dose, ...to }, now, windows),
    ]),
  ).toEqual([
    [two.id, "2026-12-04T07:00", "missed"],
    [twenty.id, "2026-12-04T12:00", "late"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("one time becoming two after taking today's: only the new second slot is added", () => {
  const change = edited(daily(["18:30"]), daily(["08:00", "20:00"]), [
    evening({ status: "taken", takenAt: "2026-12-04T21:30:00.000Z" }),
  ]);
  expect(change.move).toEqual([]);
  expect(dues(change.insert)).toEqual(["2026-12-04T20:00"]);
});

test("a new time at the hour of a dose taken today isn't made a second time", () => {
  const change = edited(daily(["18:30"]), daily(["12:30", "18:30"]), [
    evening({ status: "taken", takenAt: "2026-12-04T21:30:00.000Z" }),
  ]);
  expect(change).toEqual({ move: [], insert: [], remove: [] });
});

test("a medicine added at 10:06 today doesn't get an 08:00 dose when its 20:00 moves to 12:30", () => {
  const open = dose({
    localDue: "2026-12-04T20:00",
    dueAt: "2026-12-04T23:00:00.000Z",
    missedAfter: "2026-12-05T11:00:00.000Z",
  });
  const change = edited(daily(["08:00", "20:00"]), daily(["08:00", "12:30"]), [open], {
    started: { series: "2026-12-04T13:06:00.000Z" },
  });
  expect(moves(change).map(([from, to]) => [from, to])).toEqual([
    ["2026-12-04T20:00", "2026-12-04T12:30"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("a medicine added at 10:06 today, moved again from 12:30 to 22:30, waits for 22:30", () => {
  const open = dose({
    localDue: "2026-12-04T12:30",
    dueAt: "2026-12-04T15:30:00.000Z",
    missedAfter: "2026-12-05T11:00:00.000Z",
  });
  const change = edited(daily(["08:00", "12:30"]), daily(["08:00", "22:30"]), [open], {
    started: { series: "2026-12-04T13:06:00.000Z" },
  });
  expect(moves(change).map(([from, to]) => [from, to])).toEqual([
    ["2026-12-04T12:30", "2026-12-04T22:30"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});

test("a weekday change that drops today removes today's open dose", () => {
  const open = evening();
  const change = edited(weekly([5], "18:30"), weekly([1], "18:30"), [open]);
  expect(change).toEqual({ move: [], insert: [], remove: [open.id] });
});

test("a weekday change that makes today a day for it adds today's dose", () => {
  const change = edited(weekly([1], "18:30"), weekly([1, 5], "12:30"), []);
  expect(dues(change.insert)).toEqual(["2026-12-04T12:30"]);
  expect([change.move, change.remove]).toEqual([[], []]);
});

test("an amount changed with the time goes to today's moved dose", () => {
  const to: ScheduleRule = { ...daily(["12:30"]), times: [{ time: "12:30", amount: 2 }] };
  const change = edited(daily(["18:30"]), to, [evening()]);
  expect(change.move[0]?.to.amount).toBe(2);
});

test("yesterday's open dose and later days' doses are left to planning", () => {
  const yesterday = dose({
    localDue: "2026-12-03T18:30",
    dueAt: "2026-12-03T21:30:00.000Z",
    missedAfter: "2026-12-04T21:30:00.000Z",
  });
  const tomorrow = dose({
    localDue: "2026-12-05T18:30",
    dueAt: "2026-12-05T21:30:00.000Z",
    missedAfter: "2026-12-06T21:30:00.000Z",
  });
  const change = edited(daily(["18:30"]), daily(["12:30"]), [yesterday, tomorrow, evening()]);
  expect(change.move.map(({ dose }) => dose.localDue)).toEqual(["2026-12-04T18:30"]);
  expect(change.remove).toEqual([]);
});

test("a paused medicine's open dose takes its new time too; Today hides it while paused", () => {
  const open = evening();
  const changed = revision("r2", daily(["12:30"]), atEditTime);
  const change = moveToday(
    input({
      now: atEditTime,
      revisions: [changed],
      rules: { r1: daily(["18:30"]), r2: daily(["12:30"]) },
      doses: [open],
      stops: {
        archived: false,
        finished: false,
        courseEndsAt: null,
        pause: { startsAt: "2026-12-04T12:00:00.000Z", endsAt: null },
      },
    }),
    changed,
  );
  expect(change.move.map(({ dose, to }) => [dose.id, to.localDue])).toEqual([
    [open.id, "2026-12-04T12:30"],
  ]);
  expect([change.insert, change.remove]).toEqual([[], []]);
});
