import { createdVia, reportPeriods } from "@capshug/contracts";
import { locales } from "@quintal/i18n/locales";
import { importEventSchemas, type ImportEvent } from "@quintal/import/contracts";
import { onboardingEventSchemas, type OnboardingEvent } from "@quintal/onboarding/contracts";
import { planPeriods } from "@quintal/subscriptions/contracts";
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
  purchase_started: z.object({ period: z.enum(planPeriods) }),
  purchase_completed: z.object({ period: z.enum(planPeriods), free_trial: z.boolean() }),
  purchases_restored: z.object({}),
  subscription_checked: z.object({ active: z.boolean() }),
  notifications_answered: z.object({ allowed: z.boolean() }),
  dose_taken: z.object({ timing: z.enum(doseTakenTimings) }),
  medicine_added: z.object({ created_via: z.enum(createdVia) }),
  ...onboardingEventSchemas,
  ...importEventSchemas,
};

type EventName = keyof typeof eventSchemas;
type Events = { [Name in EventName]: z.infer<(typeof eventSchemas)[Name]> };

export type AnalyticsEntry = {
  [Name in EventName]: { event: Name; properties: Events[Name] };
}[EventName];

export interface Analytics {
  screenViewed(properties: Events["screen_viewed"]): void;
  signedIn(): void;
  reportShared(properties: Events["report_shared"]): void;
  purchaseStarted(properties: Events["purchase_started"]): void;
  purchaseCompleted(properties: Events["purchase_completed"]): void;
  purchasesRestored(): void;
  subscriptionChecked(properties: Events["subscription_checked"]): void;
  notificationsAnswered(properties: Events["notifications_answered"]): void;
  doseTaken(properties: Events["dose_taken"]): void;
  medicineAdded(properties: Events["medicine_added"]): void;
  onboarding(event: OnboardingEvent): void;
  import(event: ImportEvent): void;
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  function emit<Name extends EventName>(event: Name, properties: Events[Name]) {
    record({ event, properties: eventSchemas[event].parse(properties) } as AnalyticsEntry);
  }

  return {
    screenViewed: (properties) => emit("screen_viewed", properties),
    signedIn: () => emit("signed_in", {}),
    reportShared: (properties) => emit("report_shared", properties),
    purchaseStarted: (properties) => emit("purchase_started", properties),
    purchaseCompleted: (properties) => emit("purchase_completed", properties),
    purchasesRestored: () => emit("purchases_restored", {}),
    subscriptionChecked: (properties) => emit("subscription_checked", properties),
    notificationsAnswered: (properties) => emit("notifications_answered", properties),
    doseTaken: (properties) => emit("dose_taken", properties),
    medicineAdded: (properties) => emit("medicine_added", properties),
    onboarding: ({ event, properties }) => emit(event, properties as never),
    import: ({ event, properties }) => emit(event, properties as never),
  };
}
