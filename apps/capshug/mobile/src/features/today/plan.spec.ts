import type { Dose, Today } from "@capshug/contracts";
import { expect, test } from "vitest";
import { laterOpenAtFirst, nextChangeAt, todayPlan } from "./plan.ts";

let made = 0;

function dose(localDue: string, missedAt: string | null, changes: Partial<Dose> = {}): Dose {
  made += 1;
  return {
    id: `00000000-0000-4000-8000-${String(made).padStart(12, "0")}`,
    medicineId: "00000000-0000-4000-8000-0000000000aa",
    scheduleId: "00000000-0000-4000-8000-0000000000bb",
    label: null,
    localDue,
    dueAt: `${localDue}:00.000Z`,
    amount: 1,
    status: "pending",
    missedAt,
    takenAt: null,
    timing: null,
    snoozedUntil: null,
    source: "schedule",
    version: 1,
    ...changes,
  };
}

function day(doses: Dose[], rest: Partial<Today> = {}): Today {
  const times = [...new Set(doses.map(({ dueAt }) => dueAt))].sort();
  const groups = times.map((dueAt) => ({
    dueAt,
    time: dueAt.slice(11, 16),
    doses: doses.filter((entry) => entry.dueAt === dueAt),
  }));
  return {
    remindersStopOn: null,
    remindersStopAt: null,
    remindersStopReason: null,
    date: "2026-12-04",
    timeZone: "UTC",
    groups,
    missed: [],
    done: [],
    left: doses.length,
    ...rest,
  };
}

const at = (time: string) => `2026-12-04T${time}:00.000Z`;

test("TOD-1 and TOD-4: four doses at 08:00 and two at 20:00 make one later line for each time", () => {
  const morning = Array.from({ length: 4 }, () => dose("2026-12-04T08:00", at("20:00")));
  const evening = Array.from({ length: 2 }, () => dose("2026-12-04T20:00", null));
  const plan = todayPlan(day([...morning, ...evening]), at("06:00"));
  expect(plan.dueNow).toEqual([]);
  expect(plan.later.map(({ time, doses }) => [time, doses.length])).toEqual([
    ["08:00", 4],
    ["20:00", 2],
  ]);
  expect(plan.left).toBe(6);
});

test("TOD-2: at its time a group is due now, and every late group joins the same card", () => {
  const early = dose("2026-12-04T07:00", at("19:00"));
  const morning = dose("2026-12-04T08:00", at("20:00"));
  const soon = dose("2026-12-04T08:15", at("20:15"));
  const plan = todayPlan(day([early, morning, soon]), at("08:00"));
  expect(plan.dueNow).toEqual([early, morning]);
  expect(plan.later.map(({ time }) => time)).toEqual(["08:15"]);
  expect(plan.left).toBe(3);
});

test("TOD-3 and TOD-10: a dose turns missed when its next dose arrives, before the phone asks again", () => {
  const morning = dose("2026-12-04T08:00", at("14:00"));
  const afternoon = dose("2026-12-04T14:00", at("20:00"));
  const earlier = dose("2026-12-04T06:00", at("08:00"), { status: "missed" });
  const plan = todayPlan(day([morning, afternoon], { missed: [earlier] }), at("14:00"));
  expect(plan.missed).toEqual([earlier, morning]);
  expect(plan.dueNow).toEqual([afternoon]);
  expect(plan.left).toBe(1);
});

test("a late dose from yesterday stays due until it's missed, then leaves today", () => {
  const lastNight = dose("2026-12-03T22:00", at("10:00"));
  expect(todayPlan(day([lastNight]), at("08:00")).dueNow).toEqual([lastNight]);
  const plan = todayPlan(day([lastNight]), at("10:00"));
  expect(plan.dueNow).toEqual([]);
  expect(plan.missed).toEqual([]);
});

test("TOD-15: taken and skipped doses don't count as left", () => {
  const taken = dose("2026-12-04T08:00", at("20:00"), { status: "taken", takenAt: at("08:05") });
  const plan = todayPlan(day([], { done: [taken], left: 0 }), at("09:00"));
  expect(plan).toEqual({ dueNow: [], missed: [], later: [], done: [taken], left: 0 });
});

test("the plan changes next when a dose comes due, turns late or is missed", () => {
  const morning = dose("2026-12-04T08:00", at("20:00"));
  const evening = dose("2026-12-04T20:00", null);
  const plan = day([morning, evening]);
  expect(nextChangeAt(plan, at("06:00"))).toBe(at("08:00"));
  expect(nextChangeAt(plan, at("08:00"))).toBe(at("08:30"));
  expect(nextChangeAt(plan, at("08:30"))).toBe(at("20:00"));
  expect(nextChangeAt(plan, at("20:00"))).toBe(at("20:30"));
  expect(nextChangeAt(plan, at("20:30"))).toBeNull();
  expect(nextChangeAt(day([]), at("06:00"))).toBeNull();
});

const pending = (time: string, count = 1) =>
  Array.from({ length: count }, () => dose(`2026-12-04T${time}`, null));

test("with five later doses or fewer, every later time starts open", () => {
  const one = todayPlan(day(pending("20:00")), at("06:00"));
  expect([...laterOpenAtFirst(one)]).toEqual([at("20:00")]);
  const five = todayPlan(
    day([...pending("08:00", 2), ...pending("14:00", 2), ...pending("20:00")]),
    at("06:00"),
  );
  expect([...laterOpenAtFirst(five)]).toEqual([at("08:00"), at("14:00"), at("20:00")]);
});

test("with more than five later doses, only the soonest time starts open when nothing is due now", () => {
  const six = todayPlan(day([...pending("08:00", 4), ...pending("20:00", 2)]), at("06:00"));
  expect(six.dueNow).toEqual([]);
  expect([...laterOpenAtFirst(six)]).toEqual([at("08:00")]);
});

test("with more than five later doses and something due now, every later time starts closed", () => {
  const busy = todayPlan(
    day([...pending("06:00"), ...pending("08:00", 4), ...pending("20:00", 2)]),
    at("06:00"),
  );
  expect(busy.dueNow).toHaveLength(1);
  expect([...laterOpenAtFirst(busy)]).toEqual([]);
});

test("a dose missed by someone whose date differs from the phone's still shows as missed", () => {
  const night = dose("2026-12-03T22:00", at("05:00"), { dueAt: at("01:00") });
  const plan = todayPlan(day([night], { timeZone: "Europe/Lisbon" }), at("06:00"));
  expect(plan.missed.map(({ id }) => id)).toEqual([night.id]);
});
