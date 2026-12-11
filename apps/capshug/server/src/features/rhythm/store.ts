import { and, eq, inArray, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { doses } from "../doses/tables.ts";
import { medicines, people } from "../medicines/tables.ts";
import type { RhythmStore } from "./domain.ts";
import { chapterMilestones, type ChapterFact, type Milestone } from "./chapters.pure.ts";
import { rhythmChapterSentences, rhythmChapters } from "./tables.ts";

export function rhythmStore(binding: D1Database): RhythmStore {
  const db = drizzle(binding);

  return {
    async takenTimes(accountId) {
      const rows = await db
        .select({ takenAt: doses.takenAt })
        .from(doses)
        .where(
          and(
            inArray(
              doses.medicineId,
              db
                .select({ id: medicines.id })
                .from(medicines)
                .innerJoin(people, eq(people.id, medicines.personId))
                .where(eq(people.accountId, accountId)),
            ),
            eq(doses.status, "taken"),
          ),
        );
      return rows.flatMap(({ takenAt }) => (takenAt === null ? [] : [takenAt])).sort();
    },
    async chapters(accountId) {
      const rows = await db
        .select()
        .from(rhythmChapters)
        .where(eq(rhythmChapters.accountId, accountId))
        .orderBy(desc(rhythmChapters.milestone));
      return rows.flatMap(({ milestone, unlockedAt, facts }) =>
        chapterMilestones.includes(milestone as Milestone)
          ? [
              {
                milestone: milestone as Milestone,
                unlockedAt,
                facts: JSON.parse(facts) as ChapterFact[],
              },
            ]
          : [],
      );
    },
    async unlock(accountId, chapter) {
      const inserted = await db
        .insert(rhythmChapters)
        .values({
          accountId,
          milestone: chapter.milestone,
          unlockedAt: chapter.unlockedAt,
          facts: JSON.stringify(chapter.facts),
        })
        .onConflictDoNothing()
        .returning({ milestone: rhythmChapters.milestone });
      return inserted.length > 0;
    },
    async sentences(accountId, language) {
      const rows = await db
        .select({
          milestone: rhythmChapterSentences.milestone,
          sentences: rhythmChapterSentences.sentences,
        })
        .from(rhythmChapterSentences)
        .where(
          and(
            eq(rhythmChapterSentences.accountId, accountId),
            eq(rhythmChapterSentences.language, language),
          ),
        );
      return new Map(
        rows.map(({ milestone, sentences }) => [milestone, JSON.parse(sentences) as string[]]),
      );
    },
    async keepSentences(accountId, written) {
      await db
        .insert(rhythmChapterSentences)
        .values({
          accountId,
          milestone: written.milestone,
          language: written.language,
          sentences: JSON.stringify(written.sentences),
          writtenAt: written.writtenAt,
        })
        .onConflictDoNothing();
    },
  };
}
