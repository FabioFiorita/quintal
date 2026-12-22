import type { DoseChanges, DosesContext } from "../doses/domain.ts";
import { dosesSince, MedicinesError, personAsked, type Person } from "../medicines/domain.ts";
import { addDays, localDateOf } from "../medicines/occurrences.pure.ts";
import {
  countedDoses,
  doseScope,
  settledDoses,
  startsAfter,
  streakDays,
  withImportedDays,
} from "../reports/domain.ts";
import { longestStreak, streakLookbackDays } from "../reports/report.pure.ts";
import {
  chapterFacts,
  milestonesReached,
  nextMilestone,
  type ChapterFact,
  type Milestone,
} from "./chapters.pure.ts";
import { monthBefore, monthDays, monthSummary, type MonthSummary } from "./months.pure.ts";
import {
  monthAgainstMonth,
  monthSpans,
  onTimeShare,
  rhythmCalendar,
  rhythmCalendarDays,
  takenCount,
  type Rhythm,
} from "./rhythm.pure.ts";

const utc = "UTC";
const firstDay = "1970-01-02";
const takenEarlyDays = 2;

export async function readRhythm(context: DosesContext, personId?: string): Promise<Rhythm> {
  const now = context.now();
  const [person, states] = await Promise.all([
    personAsked(context, personId),
    context.store.medicines(context.accountId, dosesSince(now), personId),
  ]);
  const timeZone = person?.timeZone ?? utc;
  const today = localDateOf(now, timeZone);
  const scope = await doseScope(context, timeZone, personId);
  const settled = person
    ? await settledDoses(context, withImportedDays(scope), firstDay, addDays(today, takenEarlyDays))
    : [];
  const past = countedDoses(scope, settled).filter(({ date }) => date <= today);
  const lookbackStart = addDays(today, 1 - streakLookbackDays);
  const current = person
    ? await streakDays(context, scope, today, {
        fromDate: lookbackStart,
        doses: past.filter(({ date }) => date >= lookbackStart),
      })
    : 0;
  const spans = monthSpans(today);
  return {
    today,
    timeZone: person?.timeZone ?? null,
    countsFrom: startsAfter(scope, addDays(today, 1 - rhythmCalendarDays)),
    streak: { current, longest: Math.max(current, longestStreak(past)) },
    onTimePercent: onTimeShare(past),
    takenTotal: takenCount(settled),
    calendar: rhythmCalendar(past, today),
    months: {
      ...spans,
      byMedicine: monthAgainstMonth(
        past,
        spans,
        states.map(({ medicine }) => ({
          medicineId: medicine.id,
          name: medicine.name,
          color: medicine.color,
        })),
      ),
    },
  };
}

export interface StoredChapter {
  milestone: Milestone;
  unlockedAt: string;
  facts: ChapterFact[];
}

export type RhythmLanguage = "en" | "pt-BR";

export interface WrittenSentences {
  milestone: Milestone;
  language: RhythmLanguage;
  sentences: string[];
  writtenAt: string;
}

export interface WrittenMonth {
  month: string;
  language: RhythmLanguage;
  sentences: string[];
  writtenAt: string;
}

export interface RhythmStore<Badge extends string = string> {
  takenTimes(accountId: string): Promise<string[]>;
  chapters(accountId: string): Promise<StoredChapter[]>;
  unlock(accountId: string, chapter: StoredChapter): Promise<boolean>;
  sentences(accountId: string, language: RhythmLanguage): Promise<Map<number, string[]>>;
  keepSentences(accountId: string, written: WrittenSentences): Promise<void>;
  month(accountId: string, month: string): Promise<MonthSummary<Badge> | undefined>;
  keepMonth(accountId: string, summary: MonthSummary<Badge>, madeAt: string): Promise<boolean>;
  monthSentences(
    accountId: string,
    month: string,
    language: RhythmLanguage,
  ): Promise<string[] | undefined>;
  keepMonthSentences(accountId: string, written: WrittenMonth): Promise<void>;
}

export interface RhythmChapter extends StoredChapter {
  sentences: string[] | null;
}

export interface RhythmContext<Badge extends string = string> extends DosesContext {
  rhythm: RhythmStore<Badge>;
}

export interface RhythmProfile {
  takenTotal: number;
  next: { milestone: Milestone; remaining: number } | null;
  chapters: RhythmChapter[];
}

export async function unlockChapters(
  context: RhythmContext,
  changes: DoseChanges,
): Promise<Milestone[]> {
  if (!changes.doses.some(({ status }) => status === "taken")) return [];
  return unlockReachedChapters(context);
}

export async function unlockReachedChapters(context: RhythmContext): Promise<Milestone[]> {
  const [takenTimes, chapters] = await Promise.all([
    context.rhythm.takenTimes(context.accountId),
    context.rhythm.chapters(context.accountId),
  ]);
  const reached = milestonesReached(
    takenTimes.length,
    new Set(chapters.map(({ milestone }) => milestone)),
  );
  if (reached.length === 0) return [];
  const now = context.now();
  const person = await context.store.selfPerson(context.accountId);
  if (!person) return [];
  const states = await context.store.medicines(context.accountId, dosesSince(now), person.id);
  const { timeZone } = person;
  const today = localDateOf(now, timeZone);
  const scope = await doseScope(context, timeZone, person.id);
  const settled = await settledDoses(context, withImportedDays(scope), firstDay, today);
  const named = states.map(({ medicine }) => ({ medicineId: medicine.id, name: medicine.name }));
  const unlocked: Milestone[] = [];
  for (const milestone of reached) {
    const reachedAt = takenTimes[milestone - 1] ?? now;
    const reachedOn = localDateOf(reachedAt, timeZone);
    const reachedBeforeImport = scope.countsFrom !== null && reachedOn <= scope.countsFrom;
    const doses = reachedBeforeImport ? settled : countedDoses(scope, settled);
    const facts = chapterFacts(
      doses.filter(({ date }) => date <= reachedOn),
      named,
    );
    if (await context.rhythm.unlock(context.accountId, { milestone, unlockedAt: now, facts })) {
      unlocked.push(milestone);
    }
  }
  return unlocked;
}

export async function readProfile(
  context: RhythmContext,
  language: RhythmLanguage,
): Promise<RhythmProfile> {
  const [takenTimes, stored, sentences] = await Promise.all([
    context.rhythm.takenTimes(context.accountId),
    context.rhythm.chapters(context.accountId),
    context.rhythm.sentences(context.accountId, language),
  ]);
  const chapters = stored.map((chapter) => ({
    ...chapter,
    sentences: sentences.get(chapter.milestone) ?? null,
  }));
  const takenTotal = takenTimes.length;
  const next = nextMilestone(takenTotal);
  return {
    takenTotal,
    next: next === null ? null : { milestone: next, remaining: next - takenTotal },
    chapters,
  };
}

export async function writeChapter(
  context: RhythmContext,
  milestone: Milestone,
  language: RhythmLanguage,
  write: (facts: ChapterFact[]) => Promise<string[]>,
): Promise<RhythmChapter> {
  const chapter = (await context.rhythm.chapters(context.accountId)).find(
    (stored) => stored.milestone === milestone,
  );
  if (chapter === undefined) throw new MedicinesError("chapter_not_found");
  const kept = (await context.rhythm.sentences(context.accountId, language)).get(milestone);
  if (kept !== undefined) return { ...chapter, sentences: kept };
  const sentences = await write(chapter.facts);
  await context.rhythm.keepSentences(context.accountId, {
    milestone,
    language,
    sentences,
    writtenAt: context.now(),
  });
  const first = (await context.rhythm.sentences(context.accountId, language)).get(milestone);
  return { ...chapter, sentences: first ?? sentences };
}

export interface EarnedInMonth<Badge extends string> {
  badge: Badge;
  earnedAt: string;
}

export async function summarizeMonth<Badge extends string>(
  context: DosesContext,
  month: string,
  { id: personId, timeZone }: Pick<Person, "id" | "timeZone">,
  earned: readonly EarnedInMonth<Badge>[],
): Promise<MonthSummary<Badge> | null> {
  const { fromDate, toDate } = monthDays(month);
  const now = context.now();
  const [states, settled] = await Promise.all([
    context.store.medicines(context.accountId, dosesSince(now), personId),
    doseScope(context, timeZone, personId).then((scope) =>
      settledDoses(context, scope, monthDays(monthBefore(month)).fromDate, toDate),
    ),
  ]);
  const badges = earned
    .filter(({ earnedAt }) => {
      const date = localDateOf(earnedAt, timeZone);
      return date >= fromDate && date <= toDate;
    })
    .sort((a, b) => a.earnedAt.localeCompare(b.earnedAt))
    .map(({ badge }) => badge);
  return monthSummary(
    month,
    settled,
    states.map(({ medicine }) => ({ medicineId: medicine.id, name: medicine.name })),
    badges,
  );
}

export interface RhythmMonth<Badge extends string = string> extends MonthSummary<Badge> {
  sentences: string[] | null;
}

export async function readMonth<Badge extends string>(
  context: RhythmContext<Badge>,
  month: string,
  language: RhythmLanguage,
): Promise<RhythmMonth<Badge>> {
  const [summary, sentences] = await Promise.all([
    context.rhythm.month(context.accountId, month),
    context.rhythm.monthSentences(context.accountId, month, language),
  ]);
  if (summary === undefined) throw new MedicinesError("month_not_found");
  return { ...summary, sentences: sentences ?? null };
}

export async function writeMonth<Badge extends string>(
  context: RhythmContext<Badge>,
  month: string,
  language: RhythmLanguage,
  write: (facts: ChapterFact[]) => Promise<string[]>,
): Promise<RhythmMonth<Badge>> {
  const read = await readMonth(context, month, language);
  if (read.sentences !== null) return read;
  const sentences = read.facts.length === 0 ? [] : await write(read.facts);
  await context.rhythm.keepMonthSentences(context.accountId, {
    month,
    language,
    sentences,
    writtenAt: context.now(),
  });
  const first = await context.rhythm.monthSentences(context.accountId, month, language);
  return { ...read, sentences: first ?? sentences };
}
