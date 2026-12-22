import { z } from "zod";
import { versionSchema } from "@quintal/api/contracts";
import { instant, stockUnits } from "../medicines/schemas.ts";

const runsOutSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ranOut") }),
  z.object({ kind: z.literal("today") }),
  z.object({ kind: z.literal("tomorrow") }),
  z.object({ kind: z.literal("inDays"), days: z.int().min(2) }),
]);

const otherPerson = z
  .string()
  .nullable()
  .describe("Who takes it, by the name the account holder gave them; null for the holder.");

const widgetMedicineSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  person: otherPerson,
  paused: z.boolean().describe("Paused now; a timed pause whose end has passed reads as active."),
  asNeeded: z
    .boolean()
    .describe("Has an as-needed schedule, so Siri's Log a dose asks for the amount."),
  stock: z.number().nullable().describe("What's left; null when not counted."),
  stockUnit: z
    .enum(stockUnits)
    .describe(
      'What the stock is counted in: the form when counted one by one, else the unit. The widget writes "30 pills left".',
    ),
  runningLow: z
    .boolean()
    .describe("isRunningLow from the contracts: out of stock, or fewer days left than its alert."),
  runsOut: runsOutSchema
    .nullable()
    .describe("runsOut from the contracts; null when it can't be told, such as as-needed only."),
});

const widgetDoseSchema = z.object({
  id: z.uuid(),
  version: versionSchema.describe("Sent back with Take, so a dose changed elsewhere answers 409."),
  medicineId: z.uuid(),
  name: z.string().describe("The medicine's name."),
  personId: z.uuid().describe("Doses due together are offered one person at a time."),
  person: otherPerson,
  localDue: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .describe("The due date and time on the person's wall clock, YYYY-MM-DDTHH:MM."),
  dueAt: instant,
  takeFrom: instant.describe("First instant Take needs no early confirmation."),
  takeUntil: instant
    .nullable()
    .describe(
      "From this instant, review timing in Today. Null when no late confirmation is needed.",
    ),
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
  medicines: z
    .array(widgetMedicineSchema)
    .describe(
      "Every medicine that isn't archived, in the app's list order, for widgets that show one chosen medicine.",
    ),
  subscriptionRequired: z
    .boolean()
    .describe(
      "True when the server confirmed the account has no active subscription, so Take would be refused with subscription_required; the widget asks the person to subscribe instead of offering Take. False when the check couldn't be made, so Take's refusal stays the fallback.",
    ),
});

export type WidgetDose = z.infer<typeof widgetDoseSchema>;
export type WidgetMedicine = z.infer<typeof widgetMedicineSchema>;
export type WidgetSnapshot = z.infer<typeof widgetSnapshotSchema>;
