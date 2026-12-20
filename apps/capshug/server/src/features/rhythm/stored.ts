import { badges, type Badge } from "@capshug/contracts";
import { z } from "zod";
import { partsOfDay, type ChapterFact } from "./chapters.pure.ts";
import type { MonthSummary } from "./months.pure.ts";

const days = z.array(z.string());

const storedFact = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("longestStreak"), streakDays: z.number(), days }),
  z.object({
    kind: z.literal("bestTimeOfDay"),
    partOfDay: z.enum(partsOfDay),
    onTimePercent: z.number(),
    days,
  }),
  z.object({
    kind: z.literal("hardestWeekday"),
    weekday: z.number(),
    onTimePercent: z.number(),
    days,
  }),
  z.object({
    kind: z.literal("mostMissed"),
    medicineId: z.string(),
    name: z.string(),
    missed: z.number(),
    days,
  }),
  z.object({
    kind: z.literal("steadiestMedicine"),
    medicineId: z.string(),
    name: z.string(),
    onTimePercent: z.number(),
    days,
  }),
  z.object({
    kind: z.literal("onTimeShare"),
    onTimePercent: z.number(),
    doses: z.number(),
    days,
  }),
]);

const storedFacts = z.array(storedFact);
const storedSentences = z.array(z.string());
const storedMonth = z.object({
  month: z.string(),
  due: z.number(),
  onTime: z.number(),
  onTimePercent: z.number(),
  bestStreak: z.number(),
  difference: z.number().nullable(),
  badges: z.array(z.enum(badges)),
  facts: storedFacts,
});

export const factsFrom = (text: string): ChapterFact[] => storedFacts.parse(JSON.parse(text));
export const sentencesFrom = (text: string): string[] => storedSentences.parse(JSON.parse(text));
export const monthFrom = (text: string): MonthSummary<Badge> => storedMonth.parse(JSON.parse(text));
