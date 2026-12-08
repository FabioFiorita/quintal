import { z } from "zod";
import { versionSchema } from "@quintal/api/contracts";
import { instant } from "../medicines/schemas.ts";

export const widgetDoseSchema = z.object({
  id: z.uuid(),
  version: versionSchema.describe("Sent back with Take, so a dose changed elsewhere answers 409."),
  medicineId: z.uuid(),
  name: z.string().describe("The medicine's name."),
  localDue: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .describe("The due date and time on the person's wall clock, YYYY-MM-DDTHH:MM."),
  dueAt: instant,
  missedAt: instant
    .nullable()
    .describe(
      "When the dose stops being the next one to take because the next dose of its schedule arrives; null when nothing follows it.",
    ),
});

export const widgetSnapshotSchema = z.object({
  timeZone: z
    .string()
    .nullable()
    .describe("The person's time zone; null before the first medicine."),
  doses: z
    .array(widgetDoseSchema)
    .describe(
      "Doses still to take that Take accepts, earliest first: late ones that aren't missed yet, then every dose through the end of tomorrow on the person's wall clock. The widget moves to the next one as time passes, without asking again.",
    ),
  subscriptionRequired: z
    .boolean()
    .describe(
      "True when the server confirmed the account has no active subscription, so Take would be refused with subscription_required; the widget asks the person to subscribe instead of offering Take. False when the check couldn't be made, so Take's refusal stays the fallback.",
    ),
});

export type WidgetDose = z.infer<typeof widgetDoseSchema>;
export type WidgetSnapshot = z.infer<typeof widgetSnapshotSchema>;
