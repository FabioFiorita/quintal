import { chapterFactSchema } from "@capshug/contracts";
import { expect, test } from "vitest";
import { addDays } from "../medicines/occurrences.pure.ts";
import type { Outcome, SettledDose } from "../reports/report.pure.ts";
import { chapterFacts, milestonesReached, nextMilestone } from "./chapters.pure.ts";

const losartana = { medicineId: "00000000-0000-4000-8000-000000000001", name: "Losartana" };
const vitamina = { medicineId: "00000000-0000-4000-8000-000000000002", name: "Vitamina D" };

function dose(
  medicine: { medicineId: string },
  date: string,
  time: string,
  outcome: Outcome,
): SettledDose {
  return { medicineId: medicine.medicineId, date, time, outcome };
}

const monday = "2026-11-02";

function fourWeeks() {
  const doses: SettledDose[] = [];
  for (let index = 0; index < 28; index += 1) {
    const date = addDays(monday, index);
    const isMonday = index % 7 === 0;
    doses.push(dose(losartana, date, "08:00", "onTime"));
    doses.push(dose(vitamina, date, "21:00", isMonday ? "missed" : index % 3 ? "onTime" : "late"));
  }
  return doses;
}

test("RHY-3: a chapter picks the longest streak, the best time of day, the hardest weekday and the medicine missed most", () => {
  const facts = chapterFacts(fourWeeks(), [losartana, vitamina]);

  expect(facts.map(({ kind }) => kind)).toEqual([
    "longestStreak",
    "bestTimeOfDay",
    "hardestWeekday",
    "mostMissed",
    "steadiestMedicine",
  ]);
  expect(facts[1]).toMatchObject({ partOfDay: "morning", onTimePercent: 100 });
  expect(facts[2]).toMatchObject({ weekday: 1, onTimePercent: 50 });
  expect(facts[2]?.days).toEqual(["2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23"]);
  expect(facts[3]).toMatchObject({ name: "Vitamina D", missed: 4 });
  expect(facts[4]).toMatchObject({ name: "Losartana", onTimePercent: 100 });
});

test("RHY-3: a streak longer than 60 days keeps its full count and only the last 60 days", () => {
  const doses = Array.from({ length: 65 }, (_, index) =>
    dose(losartana, addDays(monday, index), "08:00", "onTime"),
  );
  const streak = chapterFacts(doses, [losartana]).find(({ kind }) => kind === "longestStreak");

  expect(streak).toBeDefined();
  expect(chapterFactSchema.parse(streak)).toMatchObject({
    kind: "longestStreak",
    streakDays: 65,
  });
  expect(streak?.days).toHaveLength(60);
  expect(streak?.days[0]).toBe(addDays(monday, 5));
  expect(streak?.days.at(-1)).toBe(addDays(monday, 64));
});

test("RHY-3: milestones open at 50, 200, 500 and 1,000, each once", () => {
  expect(milestonesReached(49, new Set())).toEqual([]);
  expect(milestonesReached(50, new Set())).toEqual([50]);
  expect(milestonesReached(612, new Set([50]))).toEqual([200, 500]);
  expect(nextMilestone(32)).toBe(50);
  expect(nextMilestone(1000)).toBeNull();
});
