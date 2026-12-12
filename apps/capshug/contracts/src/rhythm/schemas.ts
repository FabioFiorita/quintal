import { z } from "zod";
import { badges } from "../achievements/schemas.ts";
import { localDate, medicineColors } from "../medicines/schemas.ts";

export const dayCompleteness = ["all", "some", "none", "nothingDue"] as const;

export type DayCompleteness = (typeof dayCompleteness)[number];

const count = z.int().min(0);
const percent = z.int().min(0).max(100);

export const rhythmDaySchema = z.object({
  date: localDate,
  due: count.describe(
    "Scheduled doses due that day that have settled: taken, skipped or missed. As-needed doses and doses still pending are left out.",
  ),
  taken: count.describe("Of those, the ones taken, on time or late."),
  completeness: z
    .enum(dayCompleteness)
    .describe(
      "all: every settled dose was taken; some: part of them; none: none of them; nothingDue: nothing settled that day.",
    ),
});

export const rhythmMedicineSchema = z.object({
  medicineId: z.uuid(),
  name: z.string(),
  color: z.enum(medicineColors),
  onTimePercent: percent.describe("This month's settled scheduled doses taken on time, rounded."),
  difference: z
    .int()
    .min(-100)
    .max(100)
    .nullable()
    .describe(
      "This month's on-time share minus last month's over the same days, in percentage points; null when those days of last month had fewer than 10 settled doses of the medicine.",
    ),
});

const span = z.object({ fromDate: localDate, toDate: localDate });

export const rhythmSchema = z.object({
  today: localDate.describe("Today on the person's wall calendar."),
  timeZone: z
    .string()
    .nullable()
    .describe("The person's time zone; null before the first medicine, when days follow UTC."),
  streak: z.object({
    current: count.describe(
      "The on-time streak achievements count: days in a row up to today with every settled scheduled dose taken on time. A late, missed or skipped dose ends it; a day with nothing settled neither counts nor ends it. Counts back at most 366 days.",
    ),
    longest: count.describe(
      "The longest run of such days since the first dose, never shorter than the current one.",
    ),
  }),
  onTimePercent: percent
    .nullable()
    .describe(
      "Settled scheduled doses since the first dose taken on time, rounded; null before any settled.",
    ),
  takenTotal: count.describe("Doses taken since the first dose, late and as-needed ones included."),
  calendar: z.array(rhythmDaySchema).describe("The last 84 days, oldest first, ending today."),
  months: z.object({
    thisMonth: span.describe("The 1st of this month to today."),
    lastMonth: span.describe(
      "The same days of last month: its 1st to the same day number, or its last day when shorter.",
    ),
    byMedicine: z
      .array(rhythmMedicineSchema)
      .describe("Each medicine with settled scheduled doses this month, by name."),
  }),
});

export type RhythmDay = z.infer<typeof rhythmDaySchema>;
export type RhythmMedicine = z.infer<typeof rhythmMedicineSchema>;
export type Rhythm = z.infer<typeof rhythmSchema>;

export const chapterMilestones = [50, 200, 500, 1000] as const;
export const partsOfDay = ["morning", "afternoon", "evening", "night"] as const;

export type ChapterMilestone = (typeof chapterMilestones)[number];
export type PartOfDay = (typeof partsOfDay)[number];

export const chapterMilestoneSchema = z
  .union(chapterMilestones.map((value) => z.literal(value)))
  .describe("Doses taken that open a chapter: 50, 200, 500 or 1,000.");
const factDays = z
  .array(localDate)
  .max(60)
  .describe("The days behind the fact, oldest first; at most the last 60.");

export const chapterFactSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("longestStreak"),
    streakDays: z.int().min(2).describe("The longest run of days with every dose on time."),
    days: factDays,
  }),
  z.object({
    kind: z.literal("bestTimeOfDay"),
    partOfDay: z
      .enum(partsOfDay)
      .describe("Morning 5:00 to 12:00, afternoon to 18:00, evening to 22:00, night the rest."),
    onTimePercent: percent,
    days: factDays,
  }),
  z.object({
    kind: z.literal("hardestWeekday"),
    weekday: z.int().min(0).max(6).describe("0 is Sunday."),
    onTimePercent: percent,
    days: factDays,
  }),
  z.object({
    kind: z.literal("mostMissed"),
    medicineId: z.uuid(),
    name: z.string().describe("The medicine's name when the chapter opened."),
    missed: z.int().min(1),
    days: factDays,
  }),
  z.object({
    kind: z.literal("steadiestMedicine"),
    medicineId: z.uuid(),
    name: z.string().describe("The medicine's name when the chapter opened."),
    onTimePercent: percent,
    days: factDays,
  }),
  z.object({
    kind: z.literal("onTimeShare"),
    onTimePercent: percent,
    doses: z.int().min(1).describe("Settled scheduled doses up to the milestone."),
    days: factDays,
  }),
]);

export const rhythmChapterSchema = z.object({
  milestone: chapterMilestoneSchema,
  unlockedAt: z.iso.datetime().describe("When the server opened the chapter. It never changes."),
  facts: z
    .array(chapterFactSchema)
    .max(5)
    .describe(
      "Picked by the server from the doses up to the day the milestone was reached, in this order when present: longest streak, best time of day, hardest weekday, the medicine missed most, the steadiest medicine. When fewer than 3 apply, the on-time share fills in; the days behind it are those with every dose on time.",
    ),
  sentences: z
    .array(z.string())
    .nullable()
    .describe(
      "One sentence for each fact, in the facts' order, in the language the request asked for with Accept-Language. Written once by an AI model and kept; null until then, when the phone shows the facts as plain lines.",
    ),
});

export const writeChapterSchema = z.object({
  sentences: z
    .array(z.string().max(500))
    .max(5)
    .nullable()
    .describe(
      "The sentences the phone's own model wrote, or null for the server to write them. Sentences that don't fit the facts are set aside and the server writes them instead.",
    ),
});

export const rhythmProfileSchema = z.object({
  takenTotal: count.describe("Doses taken, ever, late and as-needed ones included."),
  next: z
    .object({ milestone: chapterMilestoneSchema, remaining: z.int().min(1) })
    .nullable()
    .describe("The next chapter and the doses still to take; null after 1,000."),
  chapters: z
    .array(rhythmChapterSchema)
    .describe("Every chapter opened, newest first. Each is opened once and never changes."),
});

export const summaryMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .describe("A calendar month in the person's time zone, as YYYY-MM.");

export const rhythmMonthSchema = z.object({
  month: summaryMonthSchema,
  due: count.describe("Scheduled doses due in the month."),
  onTime: count.describe("Of those, the doses taken on time."),
  onTimePercent: percent,
  bestStreak: count.describe("The longest run of days in the month with every dose on time."),
  difference: z
    .int()
    .min(-100)
    .max(100)
    .nullable()
    .describe(
      "The on-time share minus the month before's, in points; null when the month before had fewer than 10 doses due.",
    ),
  badges: z
    .array(z.enum(badges))
    .describe("Badges earned during the month, in the order they were earned."),
  facts: z
    .array(chapterFactSchema)
    .max(2)
    .describe(
      "Up to two facts about the month for its sentences, picked as a chapter's are, without the longest streak and the on-time share the summary already shows.",
    ),
  sentences: z
    .array(z.string())
    .nullable()
    .describe(
      "One sentence for each fact, written once in the language of Accept-Language and kept, as a chapter's are; null until then.",
    ),
});

export type ChapterFact = z.infer<typeof chapterFactSchema>;
export type RhythmMonth = z.infer<typeof rhythmMonthSchema>;
export type RhythmChapter = z.infer<typeof rhythmChapterSchema>;
export type RhythmProfile = z.infer<typeof rhythmProfileSchema>;
export type WriteChapter = z.infer<typeof writeChapterSchema>;
