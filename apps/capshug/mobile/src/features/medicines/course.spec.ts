import { expect, test } from "vitest";
import { courseEndOf } from "./course.ts";

const saoPaulo = "America/Sao_Paulo";

test("MED-3: a 7-day course started today ends on the seventh day", () => {
  const endsAt = "2026-12-11T03:00:00.000Z";
  expect(courseEndOf({ courseEndsAt: endsAt, finished: false }, "2026-12-04", saoPaulo)).toEqual({
    kind: "ends",
    lastDay: "2026-12-10",
    daysLeft: 6,
  });
});
