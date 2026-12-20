import { longestStreakRun, type SettledDose } from "../reports/report.pure.ts";

export const chapterMilestones = [50, 200, 500, 1000] as const;
export type Milestone = (typeof chapterMilestones)[number];

export const partsOfDay = ["morning", "afternoon", "evening", "night"] as const;
export type PartOfDay = (typeof partsOfDay)[number];

export const factsPerChapter = { fewest: 3, most: 5 } as const;
export const daysPerFact = 60;

const fewestDosesInPart = 5;
const fewestDosesOnWeekday = 3;
const fewestDosesForSteadiest = 10;

export type ChapterFact =
  | { kind: "longestStreak"; streakDays: number; days: string[] }
  | { kind: "bestTimeOfDay"; partOfDay: PartOfDay; onTimePercent: number; days: string[] }
  | { kind: "hardestWeekday"; weekday: number; onTimePercent: number; days: string[] }
  | { kind: "mostMissed"; medicineId: string; name: string; missed: number; days: string[] }
  | {
      kind: "steadiestMedicine";
      medicineId: string;
      name: string;
      onTimePercent: number;
      days: string[];
    }
  | { kind: "onTimeShare"; onTimePercent: number; doses: number; days: string[] };

export interface NamedMedicine {
  medicineId: string;
  name: string;
}

export function milestonesReached(takenTotal: number, unlocked: ReadonlySet<number>): Milestone[] {
  return chapterMilestones.filter(
    (milestone) => milestone <= takenTotal && !unlocked.has(milestone),
  );
}

export function nextMilestone(takenTotal: number): Milestone | null {
  return chapterMilestones.find((milestone) => milestone > takenTotal) ?? null;
}

export function partOfDay(time: string): PartOfDay {
  const hour = Number(time.slice(0, 2));
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 22) return "evening";
  return "night";
}

export function weekdayOf(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

interface Tally {
  total: number;
  onTime: number;
  days: Set<string>;
}

function percentOf({ total, onTime }: Tally) {
  return Math.round((onTime / total) * 100);
}

function tallyBy<Key>(
  doses: readonly SettledDose[],
  keyOf: (dose: SettledDose) => Key,
  counts: (dose: SettledDose) => boolean,
) {
  const tallies = new Map<Key, Tally>();
  for (const dose of doses) {
    const key = keyOf(dose);
    const tally = tallies.get(key) ?? { total: 0, onTime: 0, days: new Set<string>() };
    tally.total += 1;
    if (dose.outcome === "onTime") tally.onTime += 1;
    if (counts(dose)) tally.days.add(dose.date);
    tallies.set(key, tally);
  }
  return tallies;
}

function recentDays(days: Iterable<string>) {
  return [...days].sort().slice(-daysPerFact);
}

function longestStreakFact(doses: readonly SettledDose[]): ChapterFact | null {
  const run = longestStreakRun(doses);
  return run.length < 2
    ? null
    : { kind: "longestStreak", streakDays: run.length, days: recentDays(run) };
}

function bestTimeOfDayFact(doses: readonly SettledDose[]): ChapterFact | null {
  const tallies = tallyBy(
    doses,
    (dose) => partOfDay(dose.time),
    (dose) => dose.outcome === "onTime",
  );
  const best = partsOfDay
    .flatMap((part) => {
      const tally = tallies.get(part);
      return tally && tally.total >= fewestDosesInPart ? [{ part, tally }] : [];
    })
    .sort((a, b) => percentOf(b.tally) - percentOf(a.tally) || b.tally.total - a.tally.total)[0];
  if (!best || best.tally.onTime === 0) return null;
  return {
    kind: "bestTimeOfDay",
    partOfDay: best.part,
    onTimePercent: percentOf(best.tally),
    days: recentDays(best.tally.days),
  };
}

function hardestWeekdayFact(doses: readonly SettledDose[]): ChapterFact | null {
  const tallies = tallyBy(
    doses,
    (dose) => weekdayOf(dose.date),
    (dose) => dose.outcome !== "onTime",
  );
  const hardest = [...tallies.entries()]
    .filter(([, tally]) => tally.total >= fewestDosesOnWeekday)
    .sort(([a, x], [b, y]) => percentOf(x) - percentOf(y) || y.total - x.total || a - b)[0];
  if (!hardest || hardest[1].onTime === hardest[1].total) return null;
  const [weekday, tally] = hardest;
  return {
    kind: "hardestWeekday",
    weekday,
    onTimePercent: percentOf(tally),
    days: recentDays(tally.days),
  };
}

function nameOf(medicines: readonly NamedMedicine[], medicineId: string) {
  return medicines.find((medicine) => medicine.medicineId === medicineId)?.name ?? null;
}

function mostMissedFact(
  doses: readonly SettledDose[],
  medicines: readonly NamedMedicine[],
): ChapterFact | null {
  const missed = new Map<string, string[]>();
  for (const dose of doses) {
    if (dose.outcome !== "missed") continue;
    missed.set(dose.medicineId, [...(missed.get(dose.medicineId) ?? []), dose.date]);
  }
  const [top] = [...missed.entries()]
    .flatMap(([medicineId, days]) => {
      const name = nameOf(medicines, medicineId);
      return name === null ? [] : [{ medicineId, name, days }];
    })
    .sort((a, b) => b.days.length - a.days.length || a.name.localeCompare(b.name));
  if (!top) return null;
  return {
    kind: "mostMissed",
    medicineId: top.medicineId,
    name: top.name,
    missed: top.days.length,
    days: recentDays(new Set(top.days)),
  };
}

function steadiestMedicineFact(
  doses: readonly SettledDose[],
  medicines: readonly NamedMedicine[],
  mostMissed: ChapterFact | null,
): ChapterFact | null {
  const tallies = tallyBy(
    doses,
    (dose) => dose.medicineId,
    (dose) => dose.outcome === "onTime",
  );
  const ranked = [...tallies.entries()].flatMap(([medicineId, tally]) => {
    const name = nameOf(medicines, medicineId);
    return name !== null && tally.total >= fewestDosesForSteadiest
      ? [{ medicineId, name, tally }]
      : [];
  });
  if (ranked.length < 2) return null;
  const [top] = ranked.sort(
    (a, b) => percentOf(b.tally) - percentOf(a.tally) || a.name.localeCompare(b.name),
  );
  if (!top || (mostMissed?.kind === "mostMissed" && mostMissed.medicineId === top.medicineId)) {
    return null;
  }
  return {
    kind: "steadiestMedicine",
    medicineId: top.medicineId,
    name: top.name,
    onTimePercent: percentOf(top.tally),
    days: recentDays(top.tally.days),
  };
}

function onTimeShareFact(doses: readonly SettledDose[]): ChapterFact | null {
  if (doses.length === 0) return null;
  const late = new Set(doses.flatMap(({ date, outcome }) => (outcome === "onTime" ? [] : [date])));
  const onTime = doses.filter(({ outcome }) => outcome === "onTime").length;
  return {
    kind: "onTimeShare",
    onTimePercent: Math.round((onTime / doses.length) * 100),
    doses: doses.length,
    days: recentDays(new Set(doses.flatMap(({ date }) => (late.has(date) ? [] : [date])))),
  };
}

export function chapterFacts(
  doses: readonly SettledDose[],
  medicines: readonly NamedMedicine[],
): ChapterFact[] {
  const scheduled = doses.filter(({ outcome }) => outcome !== "asNeeded");
  const mostMissed = mostMissedFact(scheduled, medicines);
  const facts = [
    longestStreakFact(scheduled),
    bestTimeOfDayFact(scheduled),
    hardestWeekdayFact(scheduled),
    mostMissed,
    steadiestMedicineFact(scheduled, medicines, mostMissed),
  ].filter((fact) => fact !== null);
  const filler = facts.length < factsPerChapter.fewest ? [onTimeShareFact(scheduled)] : [];
  return [...facts, ...filler.filter((fact) => fact !== null)].slice(0, factsPerChapter.most);
}
