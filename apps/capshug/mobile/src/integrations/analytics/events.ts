import type { EventAnalytics } from "@quintal/integrations/analytics";
import { createdVia, reportPeriods } from "@capshug/contracts";
import { phoneEventSchemas } from "@quintal/phone/events";
import { z } from "zod";

const doseTakenTimings = ["on_time", "late"] as const;
const doseTakenVia = ["app", "notification", "widget", "alarm", "siri"] as const;

export const eventSchemas = {
  ...phoneEventSchemas([
    "today",
    "medicines",
    "medicine",
    "ai-add",
    "add-medicine",
    "edit-medicine",
    "took-it",
    "refill",
    "correct-stock",
    "take-as-needed",
    "treatment-limit",
    "pause-until",
    "history",
    "reports",
    "rhythm-chapter",
    "rhythm-month",
    "edit-dose",
    "edit-refill",
    "archived-medicines",
    "privacy",
    "terms",
  ]),
  report_shared: z.object({ period: z.enum(reportPeriods), narrowed: z.boolean() }),
  notifications_answered: z.object({ allowed: z.boolean() }),
  dose_taken: z.object({ timing: z.enum(doseTakenTimings), via: z.enum(doseTakenVia) }),
  medicine_added: z.object({ created_via: z.enum(createdVia) }),
};

export type Analytics = EventAnalytics<typeof eventSchemas>;
