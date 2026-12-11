import type { DoseChanges, DosesContext } from "../doses/domain.ts";
import { dosesSince, MedicinesError } from "../medicines/domain.ts";
import { addDays, localDateOf } from "../medicines/occurrences.pure.ts";
import { settledDoses, streakDays } from "../reports/domain.ts";
import { longestStreak, streakLookbackDays } from "../reports/report.pure.ts";
import {
  chapterFacts,
  milestonesReached,
  nextMilestone,
  type ChapterFact,
  type Milestone,
} from "./chapters.pure.ts";
import {
  monthAgainstMonth,
  monthSpans,
  onTimeShare,
  rhythmCalendar,
  takenCount,
  type Rhythm,
} from "./rhythm.pure.ts";

const utc = "UTC";
const firstDay = "1970-01-02";
const takenEarlyDays = 2;

export async function readRhythm(context: DosesContext): Promise<Rhythm> {
  const now = context.now();
  const [person, states] = await Promise.all([
    context.store.selfPerson(context.accountId),
    context.store.medicines(context.accountId, dosesSince(now)),
  ]);
  const timeZone = person?.timeZone ?? utc;
  const today = localDateOf(now, timeZone);
  const scope = { timeZone, medicineId: undefined, now };
  const settled = person
    ? await settledDoses(context, scope, firstDay, addDays(today, takenEarlyDays))
    : [];
  const past = settled.filter(({ date }) => date <= today);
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

export interface RhythmStore {
  takenTimes(accountId: string): Promise<string[]>;
  chapters(accountId: string): Promise<StoredChapter[]>;
  unlock(accountId: string, chapter: StoredChapter): Promise<boolean>;
  sentences(accountId: string, language: RhythmLanguage): Promise<Map<number, string[]>>;
  keepSentences(accountId: string, written: WrittenSentences): Promise<void>;
}

export interface RhythmChapter extends StoredChapter {
  sentences: string[] | null;
}

export interface RhythmContext extends DosesContext {
  rhythm: RhythmStore;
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
  const [person, states] = await Promise.all([
    context.store.selfPerson(context.accountId),
    context.store.medicines(context.accountId, dosesSince(now)),
  ]);
  const timeZone = person?.timeZone ?? utc;
  const today = localDateOf(now, timeZone);
  const settled = await settledDoses(
    context,
    { timeZone, medicineId: undefined, now },
    firstDay,
    today,
  );
  const named = states.map(({ medicine }) => ({ medicineId: medicine.id, name: medicine.name }));
  const unlocked: Milestone[] = [];
  for (const milestone of reached) {
    const reachedAt = takenTimes[milestone - 1] ?? now;
    const reachedOn = localDateOf(reachedAt, timeZone);
    const facts = chapterFacts(
      settled.filter(({ date }) => date <= reachedOn),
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
