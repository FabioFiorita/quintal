import {
  draftsFromReading,
  limits,
  medicineReadingSchema,
  chapterSentences,
  chapterWritingSchema,
  type ChapterFact,
} from "@capshug/contracts";
import { CapshugApiError } from "../../../errors.ts";

import { fail } from "./local-validation.ts";

import type { ChapterModelControls } from "./local-options.ts";

function startOfNextMonth(now: string) {
  const today = new Date(now);
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)).toISOString();
}

export function localDraftModel(now: () => string) {
  const answers: unknown[] = [];
  const usedByMonth = new Map<string, number>();
  let monthlyLimit: number = limits.aiDraftsPerMonth;
  let broken = false;
  return {
    controls: {
      answer: (...readings: unknown[]) => {
        answers.push(...readings);
      },
      limitTo: (limit: number) => {
        monthlyLimit = limit;
      },
      breakDown: (isBroken: boolean) => {
        broken = isBroken;
      },
    },
    draft() {
      const at = now();
      const month = at.slice(0, 7);
      const used = usedByMonth.get(month) ?? 0;
      if (used >= monthlyLimit) {
        throw new CapshugApiError(429, {
          error: "ai_limit_reached",
          resetsAt: startOfNextMonth(at),
        });
      }
      if (broken || answers.length === 0) fail(503, "ai_failed");
      const reading = medicineReadingSchema.safeParse(answers.shift());
      if (!reading.success) fail(503, "ai_failed");
      usedByMonth.set(month, used + 1);
      return draftsFromReading(reading.data);
    },
  };
}

export function localChapterModel() {
  const writings: unknown[] = [];
  let broken = false;
  return {
    controls: {
      answer: (...written: unknown[]) => {
        writings.push(...written);
      },
      breakDown: (isBroken: boolean) => {
        broken = isBroken;
      },
    } satisfies ChapterModelControls,
    write(facts: ChapterFact[]) {
      if (broken || writings.length === 0) fail(503, "ai_failed");
      const written = chapterWritingSchema.safeParse(writings.shift());
      const sentences = written.success ? chapterSentences(facts, written.data.sentences) : null;
      if (sentences === null) fail(503, "ai_failed");
      return sentences;
    },
  };
}
