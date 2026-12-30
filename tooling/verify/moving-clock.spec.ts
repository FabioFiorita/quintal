import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { movingClock, timeAsked } from "./moving-clock.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-01-10T12:00:00Z"), toFake: ["Date"] });
  vi.stubGlobal("Date", Date);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const readElsewhere = () => (Reflect.construct(Date, []) as Date).toISOString();

test("a moved clock runs on from the new time for everything in the process", () => {
  const clock = movingClock();
  clock.move("2026-03-01T08:00:00Z");
  expect(readElsewhere()).toBe("2026-03-01T08:00:00.000Z");
  vi.setSystemTime("2026-01-10T12:05:00Z");
  expect(readElsewhere()).toBe("2026-03-01T08:05:00.000Z");
  clock.move("+3d");
  expect(clock.read()).toBe("2026-03-04T08:05:00.000Z");
  expect(new Date("2020-01-01T00:00:00Z").toISOString()).toBe("2020-01-01T00:00:00.000Z");
  clock.move("now");
  expect(clock.read()).toBe("2026-01-10T12:05:00.000Z");
});

test("a time it can't read says how to write one", () => {
  expect(() => timeAsked("tomorrow", 0, 0)).toThrow("Use clock <");
});
