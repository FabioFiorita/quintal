import { z } from "zod";
import { personQuerySchema } from "../people/schemas.ts";
import { deviceIdSchema, versionSchema } from "@quintal/api/contracts";
import {
  amount,
  doseSources,
  instant,
  type DoseSource,
  type ScheduleKind,
  limits,
  localDate,
  medicineSchema,
  timestamp,
} from "../medicines/schemas.ts";

const doseStates = ["pending", "late", "missed", "taken", "skipped"] as const;
const doseTimings = ["early", "on_time", "late"] as const;

export type DoseState = (typeof doseStates)[number];
export type DoseTiming = (typeof doseTimings)[number];

export const doseWindows = {
  lateAfterMinutes: 30,
  earlyBeforeMinutes: 30,
} as const;

const minute = 60_000;
const veryLateShare = 0.9;

export function takeWindow(
  dose: { readonly dueAt: string; readonly missedAt: string | null },
  nextDoseAt: string | null,
  scheduleKind?: ScheduleKind,
) {
  const due = Date.parse(dose.dueAt);
  const from = due - doseWindows.earlyBeforeMinutes * minute;
  if (scheduleKind === "after_last" || dose.missedAt === null || nextDoseAt === null)
    return { from, until: null };
  const next = Date.parse(nextDoseAt) > due ? nextDoseAt : dose.missedAt;
  const gap = Date.parse(next) - due;
  return gap > 0
    ? { from, until: due + gap * veryLateShare, nextDoseAt: next }
    : { from, until: null };
}

export function doseTiming(
  dose: { readonly source: DoseSource; readonly dueAt: string },
  takenAt: string | null,
): DoseTiming | null {
  if (takenAt === null || dose.source !== "schedule") return null;
  const minutesLate = (Date.parse(takenAt) - Date.parse(dose.dueAt)) / minute;
  if (minutesLate < -doseWindows.earlyBeforeMinutes) return "early";
  return minutesLate > doseWindows.lateAfterMinutes ? "late" : "on_time";
}

export function deleteReopens(
  dose: { readonly source: DoseSource; readonly localDue: string },
  today: string,
) {
  return dose.source === "schedule" && dose.localDue.slice(0, 10) >= today;
}

export const doseSchema = z.object({
  id: z.uuid(),
  medicineId: z.uuid(),
  scheduleId: z
    .uuid()
    .nullable()
    .describe("The schedule this dose comes from; null for an as-needed dose."),
  label: z.string().nullable().describe("The schedule's label when the dose was planned."),
  localDue: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .describe("The due date and time on the person's wall clock, YYYY-MM-DDTHH:MM."),
  dueAt: instant.describe("The due moment in UTC; for an as-needed dose, when it was taken."),
  amount: z.number(),
  status: z
    .enum(doseStates)
    .describe(
      "Pending up to 30 minutes after the time, then late, then missed once the next dose of its schedule arrives.",
    ),
  missedAt: instant
    .nullable()
    .describe(
      "When a dose not taken or skipped counts as missed: the next dose of its schedule, at most a day later. Null for as-needed doses.",
    ),
  takenAt: instant.nullable(),
  timing: z
    .enum(doseTimings)
    .nullable()
    .describe(
      "For a taken scheduled dose: more than 30 minutes before the time is early, up to 30 minutes after is on time, later is late.",
    ),
  snoozedUntil: instant.nullable(),
  source: z.enum(doseSources),
  version: versionSchema.describe(
    "Goes up each time the dose is taken, skipped or undone; turning missed leaves it.",
  ),
});

export const todayQuerySchema = personQuerySchema.extend({
  date: localDate.describe("The day to show, on the person's wall calendar."),
});

const doseGroupSchema = z.object({
  dueAt: instant,
  time: z.string().describe("The group's time on the person's wall clock, HH:MM."),
  doses: z.array(doseSchema).min(1),
});

const remindersStopReasons = ["plan_ended", "never_subscribed"] as const;
export type RemindersStopReason = (typeof remindersStopReasons)[number];

export const todaySchema = z.object({
  date: localDate,
  timeZone: z
    .string()
    .nullable()
    .describe("The person's time zone; null before the first medicine."),
  groups: z
    .array(doseGroupSchema)
    .describe(
      "Pending and late doses grouped by due time, earliest first. On the current day, a late dose from the day before is still here until it counts as missed.",
    ),
  missed: z
    .array(doseSchema)
    .describe("The day's missed doses, which can still be taken or skipped."),
  done: z.array(doseSchema).describe("The day's taken and skipped doses, by due time."),
  left: z
    .int()
    .min(0)
    .describe("How many doses are still to take, the count of every group's doses."),
  remindersStopOn: localDate
    .nullable()
    .describe(
      "Without a subscription, the local date dose reminders stop: 30 days after the plan ended, or after the account was created when it never had one. Null while subscribed.",
    ),
  remindersStopAt: instant
    .nullable()
    .default(null)
    .describe(
      "Without a subscription, the moment dose reminders stop, on remindersStopOn. Before it they come without Take or Snooze, and the phone's alarms follow the same rule (doseReminderAt). Null while subscribed, and from a server older than this field.",
    ),
  remindersStopReason: z
    .enum(remindersStopReasons)
    .nullable()
    .describe(
      "Why reminders stop on remindersStopOn: plan_ended when the account had a plan that ended, never_subscribed when it never had one. Null while subscribed.",
    ),
});

const doseVersions = z
  .array(z.object({ id: z.uuid(), version: versionSchema }))
  .min(1)
  .max(limits.dosesPerAction)
  .refine((doses) => new Set(doses.map(({ id }) => id)).size === doses.length)
  .describe(
    "Each dose with the version the device saw. A dose already in the asked-for state is left as it is; one that changed since answers 409 dose_changed, and nothing is recorded.",
  );

export const takeDosesSchema = z.object({
  doses: doseVersions,
  takenAt: timestamp
    .optional()
    .describe(
      "When they were taken; defaults to now, and a time ahead of the server's clock counts as now.",
    ),
});

export const doseVersionsSchema = z.object({ doses: doseVersions });

export const takeAsNeededSchema = z.object({
  id: deviceIdSchema.describe("Sending the same dose twice records it once."),
  amount,
  takenAt: timestamp
    .optional()
    .describe("Defaults to now; a time ahead of the server's clock counts as now."),
});

export const doseChangesSchema = z.object({
  applied: z
    .array(z.string())
    .optional()
    .describe(
      "Dose IDs taken or skipped by this request, including when it is sent again after its answer was lost. A dose another request took is left out.",
    ),
  doses: z
    .array(doseSchema)
    .describe("The doses after the change. An undone as-needed dose is gone."),
  medicines: z
    .array(medicineSchema)
    .describe("Each affected medicine, with its new stock and next dose."),
});

export type Dose = z.infer<typeof doseSchema>;
export type DoseGroup = z.infer<typeof doseGroupSchema>;
export type Today = z.infer<typeof todaySchema>;
export type TakeDoses = z.input<typeof takeDosesSchema>;
export type DoseVersions = z.input<typeof doseVersionsSchema>;
export type TakeAsNeeded = z.input<typeof takeAsNeededSchema>;
export type DoseChanges = z.infer<typeof doseChangesSchema>;
