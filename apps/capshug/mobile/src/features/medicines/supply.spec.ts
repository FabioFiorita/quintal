import { dailyUse, isRunningLow, type Schedule } from "@capshug/contracts";
import { expect, test } from "vitest";
import { runsOut } from "./supply.ts";

const base = {
  id: "s",
  startsOn: "2026-12-01",
  label: null,
  effectiveFrom: "2026-12-01T00:00:00Z",
};

function daily(amounts: number[], extra: Partial<Extract<Schedule, { kind: "times" }>> = {}) {
  return {
    ...base,
    kind: "times",
    times: amounts.map((amount, index) => ({ time: `0${index}:00`, amount })),
    every: 1,
    unit: "day",
    weekdays: null,
    cycle: null,
    ...extra,
  } satisfies Schedule;
}

const asNeeded = { ...base, kind: "as_needed" } satisfies Schedule;

function medicine(stock: number | null, schedules: Schedule[], extra = {}) {
  return {
    stock,
    schedules,
    status: "active" as const,
    finished: false,
    lowStockDays: 7,
    ...extra,
  };
}

test("estimates the daily amount from every kind of schedule", () => {
  expect(dailyUse([daily([1, 1])])).toBe(2);
  expect(dailyUse([daily([1], { every: 2 })])).toBe(0.5);
  expect(dailyUse([daily([2], { unit: "week", weekdays: [1, 3, 5] })])).toBeCloseTo(6 / 7);
  expect(dailyUse([daily([1], { cycle: { onDays: 21, offDays: 7 } })])).toBe(0.75);
  expect(
    dailyUse([{ ...base, kind: "interval", everyHours: 8, first: { time: "08:00", amount: 5 } }]),
  ).toBe(15);
  expect(dailyUse([daily([1]), asNeeded])).toBe(1);
  expect(dailyUse([asNeeded])).toBeNull();
});

test("STK-3: ran out, today, tomorrow or in N days", () => {
  expect(runsOut(medicine(10, [daily([1, 1])]))).toEqual({ kind: "inDays", days: 5 });
  expect(runsOut(medicine(3, [daily([1])]))).toEqual({ kind: "inDays", days: 3 });
  expect(runsOut(medicine(1.5, [daily([1])]))).toEqual({ kind: "tomorrow" });
  expect(runsOut(medicine(1, [daily([1, 1])]))).toEqual({ kind: "today" });
  expect(runsOut(medicine(0, [daily([1])]))).toEqual({ kind: "ranOut" });
  expect(runsOut(medicine(0, [asNeeded]))).toEqual({ kind: "ranOut" });
});

test("no estimate without counted stock, a schedule to follow, or while paused or finished", () => {
  expect(runsOut(medicine(null, [daily([1])]))).toBeNull();
  expect(runsOut(medicine(10, [asNeeded]))).toBeNull();
  expect(runsOut(medicine(10, [daily([1])], { status: "paused" }))).toBeNull();
  expect(runsOut(medicine(10, [daily([1])], { finished: true }))).toBeNull();
});

test("MED-2: running low under the medicine's own number of days, or once it ran out", () => {
  expect(isRunningLow(medicine(5, [daily([1])]))).toBe(true);
  expect(isRunningLow(medicine(7, [daily([1])]))).toBe(false);
  expect(isRunningLow(medicine(5, [daily([1])], { lowStockDays: 3 }))).toBe(false);
  expect(isRunningLow(medicine(0, [asNeeded]))).toBe(true);
  expect(isRunningLow(medicine(3, [asNeeded]))).toBe(false);
  expect(isRunningLow(medicine(null, [daily([1])]))).toBe(false);
  expect(isRunningLow(medicine(0, [daily([1])], { status: "paused" }))).toBe(false);
  expect(isRunningLow(medicine(0, [daily([1])], { finished: true }))).toBe(false);
});
