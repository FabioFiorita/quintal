import {
  draftsFromReading,
  limits,
  medicineReadingSchema,
  messageReadingSchema,
  chapterSentences,
  chapterWritingSchema,
  type ChapterFact,
  type MedicineMessage,
  type MedicineSource,
  type MessageReading,
} from "@capshug/contracts";
import { CapshugApiError } from "../../../product.ts";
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
  let answerMessage: ((message: MedicineMessage) => MessageReading) | undefined;
  return {
    controls: {
      answer: (...readings: unknown[]) => {
        answers.push(...readings);
      },
      answerMessagesWith: (reply: (message: MedicineMessage) => MessageReading) => {
        answerMessage = reply;
      },
      limitTo: (limit: number) => {
        monthlyLimit = limit;
      },
      breakDown: (isBroken: boolean) => {
        broken = isBroken;
      },
    },
    draft(source: MedicineSource) {
      const at = now();
      const month = at.slice(0, 7);
      const used = usedByMonth.get(month) ?? 0;
      if (used >= monthlyLimit) {
        throw new CapshugApiError(429, {
          error: "ai_limit_reached",
          resetsAt: startOfNextMonth(at),
        });
      }
      const scripted = "text" in source ? answerMessage?.(source) : undefined;
      if (broken || (!scripted && answers.length === 0))
        throw new CapshugApiError(503, { error: "ai_failed" });
      const schema = "text" in source ? messageReadingSchema : medicineReadingSchema;
      const reading = schema.safeParse(scripted ?? answers.shift());
      if (!reading.success) throw new CapshugApiError(503, { error: "ai_failed" });
      usedByMonth.set(month, used + 1);
      return draftsFromReading(reading.data, "text" in source ? source.soFar?.length : 0);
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
      if (broken || writings.length === 0) throw new CapshugApiError(503, { error: "ai_failed" });
      const written = chapterWritingSchema.safeParse(writings.shift());
      const sentences = written.success ? chapterSentences(facts, written.data.sentences) : null;
      if (sentences === null) throw new CapshugApiError(503, { error: "ai_failed" });
      return sentences;
    },
  };
}
