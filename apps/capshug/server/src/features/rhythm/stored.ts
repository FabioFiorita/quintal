import { chapterFactSchema, rhythmMonthSchema, type ChapterFact } from "@capshug/contracts";
import { z } from "zod";
import { daysPerFact } from "./chapters.pure.ts";
import type { MonthSummary } from "./months.pure.ts";

const storedFact = z
  .looseObject({ days: z.array(z.string()) })
  .transform((fact) => ({ ...fact, days: fact.days.slice(-daysPerFact) }))
  .pipe(chapterFactSchema);

const storedFacts = z.array(storedFact);
const storedSentences = z.array(z.string());
const storedMonth = rhythmMonthSchema.omit({ sentences: true });

export const factsFrom = (text: string): ChapterFact[] => storedFacts.parse(JSON.parse(text));
export const sentencesFrom = (text: string): string[] => storedSentences.parse(JSON.parse(text));
export const monthFrom = (text: string): MonthSummary => storedMonth.parse(JSON.parse(text));
