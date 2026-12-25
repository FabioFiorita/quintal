import { z } from "zod";
import { chapterMilestoneSchema, summaryMonthSchema } from "../rhythm/schemas.ts";
import { deviceIdSchema, versionSchema } from "@quintal/api/contracts";
import { doseVersionsSchema } from "../doses/schemas.ts";
import { instant, timestamp } from "../medicines/schemas.ts";
import { limits } from "../medicines/values.pure.ts";
import { doseVerbs, type DoseVerb } from "../medicines/verbs.pure.ts";
import { reportLanguages } from "../reports/schemas.ts";

export const devicePlatforms = ["ios", "android"] as const;
export const deviceLanguages = reportLanguages;
export const snoozeMinutes = [5, 15] as const;

export type DevicePlatform = (typeof devicePlatforms)[number];
export type DeviceLanguage = (typeof deviceLanguages)[number];
export type SnoozeMinutes = (typeof snoozeMinutes)[number];

const pushTokenSchema = z
  .string()
  .regex(/^Expo(?:nent)?PushToken\[[^\]]{1,200}\]$/)
  .describe("The Expo push token the phone got for this app.");

export const registerDeviceSchema = z.object({
  id: deviceIdSchema.describe(
    "Made by the phone once and kept across sign-ins. Registering again updates the device.",
  ),
  pushToken: pushTokenSchema.describe(
    "A token another device or account registered moves to this one, so a phone never gets the previous person's reminders.",
  ),
  platform: z.enum(devicePlatforms),
  language: z.enum(deviceLanguages).describe("The language of this device's reminders."),
  criticalAlertsEnabled: z
    .boolean()
    .describe(
      "Whether the person allowed critical alerts. Without it, a Critical medicine's reminder is sent as Time Sensitive.",
    ),
  reminderVerbs: z
    .array(z.enum(doseVerbs))
    .optional()
    .describe(
      "The verbs whose reminder buttons this app registered, each a category in doseCategories. An app that sends none only knows the take buttons, so every reminder it gets uses the dose category.",
    ),
});

export const deviceSchema = z.object({
  id: z.uuid(),
  platform: z.enum(devicePlatforms),
  language: z.enum(deviceLanguages),
  criticalAlertsEnabled: z.boolean(),
  reminderVerbs: z
    .array(z.enum(doseVerbs))
    .default(["take"])
    .describe(
      "The verbs whose reminder buttons the device has; take when it registered none or the server is older than this field.",
    ),
  disabledAt: instant
    .nullable()
    .describe(
      "When Apple or Google rejected the push token. The device gets no reminders until it registers again.",
    ),
  createdAt: instant,
  updatedAt: instant,
});

export const devicesSchema = z.array(deviceSchema);

export const deviceParamsSchema = z.object({ deviceId: z.uuid() });

export const alarmCoverageSchema = z.object({
  doseIds: z
    .array(z.uuid())
    .max(limits.alarmsPerDevice)
    .describe(
      "Every upcoming dose this device scheduled as an alarm, replacing what it reported before. Doses of other accounts are ignored.",
    ),
});

export const snoozeDosesSchema = doseVersionsSchema.extend({
  minutes: z
    .union(snoozeMinutes.map((minutes) => z.literal(minutes)))
    .describe(
      "The reminder comes again this many minutes after `snoozedAt`, instead of the follow-up. A dose already taken or skipped is left as it is.",
    ),
  snoozedAt: timestamp
    .optional()
    .describe(
      "When the person asked, so a snooze sent after the phone was offline counts from the tap; defaults to now, and a time ahead of the server's clock counts as now. A reminder whose time has already passed comes at the next run.",
    ),
});

const doseKeySchema = z.object({ id: z.uuid(), version: versionSchema });

export const pushKinds = [
  "doses_due",
  "doses_follow_up",
  "doses_resolved",
  "low_stock",
  "course_end",
  "rhythm_chapter",
  "rhythm_month",
] as const;

export type PushKind = (typeof pushKinds)[number];

export const pushDataSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["doses_due", "doses_follow_up"]),
    dueAt: instant,
    reviewAt: instant.optional(),
    doses: z.array(doseKeySchema).min(1),
  }),
  z.object({ kind: z.literal("doses_resolved"), doseIds: z.array(z.uuid()).min(1) }),
  z.object({ kind: z.literal("low_stock"), medicineIds: z.array(z.uuid()).min(1) }),
  z.object({ kind: z.literal("course_end"), medicineId: z.uuid() }),
  z.object({
    kind: z.literal("rhythm_chapter"),
    milestone: chapterMilestoneSchema,
  }),
  z.object({
    kind: z.literal("rhythm_month"),
    month: summaryMonthSchema,
  }),
]);

export const reminderPreferencesSchema = z.object({
  lowStockAlerts: z
    .boolean()
    .describe(
      "Whether the daily 10:00 reminder about medicines running low is sent. On until the person turns it off.",
    ),
  progressNotifications: z
    .boolean()
    .describe(
      "Whether a push announces each new chapter of Your rhythm and the month's summary on the 1st at 9:00. On until the person turns it off. Without it, chapters still open in silence and no summary is made.",
    ),
});

export const updateReminderPreferencesSchema = reminderPreferencesSchema.partial();

export const doseCategories = {
  take: "dose",
  use: "dose_use",
  apply: "dose_apply",
  inject: "dose_inject",
} as const satisfies Record<DoseVerb, string>;

export type RegisterDevice = z.input<typeof registerDeviceSchema>;
export type Device = z.infer<typeof deviceSchema>;
export type Devices = z.infer<typeof devicesSchema>;
export type AlarmCoverage = z.input<typeof alarmCoverageSchema>;
export type SnoozeDoses = z.input<typeof snoozeDosesSchema>;
export type PushData = z.infer<typeof pushDataSchema>;
export type ReminderPreferences = z.infer<typeof reminderPreferencesSchema>;
export type UpdateReminderPreferences = z.input<typeof updateReminderPreferencesSchema>;
