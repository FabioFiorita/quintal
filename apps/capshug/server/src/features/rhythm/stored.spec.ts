import { addDays } from "@capshug/contracts/rules";
import { expect, test } from "vitest";
import { factsFrom } from "./stored.ts";

test("a streak kept before its days were cut to 60 opens with the last 60", () => {
  const days = Array.from({ length: 90 }, (_, index) => addDays("2026-09-01", index));
  const kept = JSON.stringify([{ kind: "longestStreak", streakDays: 90, days }]);
  expect(factsFrom(kept)).toEqual([
    { kind: "longestStreak", streakDays: 90, days: days.slice(30) },
  ]);
});
