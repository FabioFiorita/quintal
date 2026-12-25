import type { EventAnalytics } from "@quintal/integrations/analytics";
import { createdVia, reportPeriods } from "@capshug/contracts";
import { locales } from "@quintal/i18n/locales";
import { importEventSchemas } from "@quintal/import/contracts";
import { onboardingEventSchemas } from "@quintal/onboarding/contracts";
import { phonePurchaseEventSchemas } from "@quintal/subscriptions/contracts";
import { z } from "zod";

export const screens = [
  "sign-in",
  "verify-email",
  "onboarding",
  "paywall",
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
  "account",
  "archived-medicines",
  "privacy",
  "terms",
  "import",
] as const;
export type ScreenName = (typeof screens)[number];

const doseTakenTimings = ["on_time", "late"] as const;

export const eventSchemas = {
  screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  signed_in: z.object({}),
  report_shared: z.object({ period: z.enum(reportPeriods), narrowed: z.boolean() }),
  ...phonePurchaseEventSchemas,
  notifications_answered: z.object({ allowed: z.boolean() }),
  dose_taken: z.object({ timing: z.enum(doseTakenTimings) }),
  medicine_added: z.object({ created_via: z.enum(createdVia) }),
  ...onboardingEventSchemas,
  ...importEventSchemas,
};

export type Analytics = EventAnalytics<typeof eventSchemas>;
