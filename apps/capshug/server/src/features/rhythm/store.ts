import { and, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { RhythmStore } from "./domain.ts";
import { chapterMilestones } from "@capshug/contracts/rules";
import { factsFrom, monthFrom, sentencesFrom } from "./stored.ts";
import {
  rhythmChapterSentences,
  rhythmChapters,
  rhythmMonthSentences,
  rhythmMonths,
} from "./tables.ts";

export function rhythmStore(binding: D1Database): RhythmStore {
  const db = drizzle(binding);

  return {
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
          ...written,
          accountId,
          sentences: JSON.stringify(written.sentences),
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
          ...written,
          accountId,
          sentences: JSON.stringify(written.sentences),
        })
        .onConflictDoNothing();
    },
  };
}
