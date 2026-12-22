import { and, eq, inArray, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { doses } from "../doses/tables.ts";
import { medicines, people } from "../medicines/tables.ts";
import type { RhythmStore } from "./domain.ts";
import type { Badge } from "@capshug/contracts";
import { chapterMilestones } from "./chapters.pure.ts";
import { factsFrom, monthFrom, sentencesFrom } from "./stored.ts";
import {
  rhythmChapterSentences,
  rhythmChapters,
  rhythmMonthSentences,
  rhythmMonths,
} from "./tables.ts";

export function rhythmStore(binding: D1Database): RhythmStore<Badge> {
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
                .where(and(eq(people.accountId, accountId), eq(people.isSelf, true))),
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
      return rows.flatMap(({ unlockedAt, facts, ...row }) => {
        const milestone = chapterMilestones.find((known) => known === row.milestone);
        return milestone ? [{ milestone, unlockedAt, facts: factsFrom(facts) }] : [];
      });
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
      return new Map(rows.map(({ milestone, sentences }) => [milestone, sentencesFrom(sentences)]));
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
    async month(accountId, month) {
      const [row] = await db
        .select({ summary: rhythmMonths.summary })
        .from(rhythmMonths)
        .where(and(eq(rhythmMonths.accountId, accountId), eq(rhythmMonths.month, month)));
      return row && monthFrom(row.summary);
    },
    async keepMonth(accountId, summary, madeAt) {
      const inserted = await db
        .insert(rhythmMonths)
        .values({ accountId, month: summary.month, summary: JSON.stringify(summary), madeAt })
        .onConflictDoNothing()
        .returning({ month: rhythmMonths.month });
      return inserted.length > 0;
    },
    async monthSentences(accountId, month, language) {
      const [row] = await db
        .select({ sentences: rhythmMonthSentences.sentences })
        .from(rhythmMonthSentences)
        .where(
          and(
            eq(rhythmMonthSentences.accountId, accountId),
            eq(rhythmMonthSentences.month, month),
            eq(rhythmMonthSentences.language, language),
          ),
        );
      return row && sentencesFrom(row.sentences);
    },
    async keepMonthSentences(accountId, written) {
      await db
        .insert(rhythmMonthSentences)
        .values({
          accountId,
          month: written.month,
          language: written.language,
          sentences: JSON.stringify(written.sentences),
          writtenAt: written.writtenAt,
        })
        .onConflictDoNothing();
    },
  };
}
