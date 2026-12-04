import { expect, test } from "vitest";
import { courseEndOf, formatDay } from "./course.ts";

const saoPaulo = "America/Sao_Paulo";

test("MED-3: a 7-day course started today ends on the seventh day", () => {
  const endsAt = "2026-12-11T03:00:00.000Z";
  expect(courseEndOf({ courseEndsAt: endsAt, finished: false }, "2026-12-04", saoPaulo)).toEqual({
    kind: "ends",
    lastDay: "2026-12-10",
    daysLeft: 6,
  });
});

test("counts the days left on the phone's calendar, to today on the last day", () => {
  const endsAt = "2026-12-12T23:59:00.000Z";
  expect(courseEndOf({ courseEndsAt: endsAt, finished: false }, "2026-12-12", saoPaulo)).toEqual({
    kind: "ends",
    lastDay: "2026-12-12",
    daysLeft: 0,
  });
});

test("a finished course says so, and no end date shows nothing", () => {
  expect(courseEndOf({ courseEndsAt: null, finished: true }, "2026-12-04")).toEqual({
    kind: "finished",
  });
  expect(courseEndOf({ courseEndsAt: null, finished: false }, "2026-12-04")).toBeNull();
});

test("writes the day the way each language does", () => {
  expect(formatDay("2026-12-12", "en")).toBe("Dec 12");
  expect(formatDay("2026-12-12", "pt-BR")).toBe("12 de dez.");
});
