import { importEventSchemas, type ImportEvent } from "@quintal/import/contracts";
import { onboardingEventSchemas, type OnboardingEvent } from "@quintal/onboarding/contracts";
import { planPeriods } from "@quintal/subscriptions/contracts";
import { listKinds } from "@tastik/contracts";
import { locales } from "@quintal/i18n/locales";
import { z } from "zod";

export const screens = [
  "sign-in",
  "verify-email",
  "lists",
  "search",
  "list",
  "new-list",
  "edit-list",
  "edit-item",
  "organize",
  "tags",
  "members",
  "account",
  "onboarding",
  "paywall",
  "import",
] as const;
export type ScreenName = (typeof screens)[number];

export const eventSchemas = {
  screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  list_created: z.object({ kind: z.enum(listKinds) }),
  invitation_sent: z.object({}),
  signed_in: z.object({}),
  purchase_started: z.object({ period: z.enum(planPeriods) }),
  purchase_completed: z.object({ period: z.enum(planPeriods), free_trial: z.boolean() }),
  purchases_restored: z.object({}),
  subscription_checked: z.object({ active: z.boolean() }),
  assistant_disconnected: z.object({}),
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
  listCreated(kind: Events["list_created"]["kind"]): void;
  invitationSent(): void;
  signedIn(): void;
  purchaseStarted(properties: Events["purchase_started"]): void;
  purchaseCompleted(properties: Events["purchase_completed"]): void;
  purchasesRestored(): void;
  subscriptionChecked(properties: Events["subscription_checked"]): void;
  assistantDisconnected(): void;
  onboarding(event: OnboardingEvent): void;
  import(event: ImportEvent): void;
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  function emit<Name extends EventName>(event: Name, properties: Events[Name]) {
    record({ event, properties: eventSchemas[event].parse(properties) } as AnalyticsEntry);
  }

  return {
    screenViewed: (properties) => emit("screen_viewed", properties),
    listCreated: (kind) => emit("list_created", { kind }),
    invitationSent: () => emit("invitation_sent", {}),
    signedIn: () => emit("signed_in", {}),
    purchaseStarted: (properties) => emit("purchase_started", properties),
    purchaseCompleted: (properties) => emit("purchase_completed", properties),
    purchasesRestored: () => emit("purchases_restored", {}),
    subscriptionChecked: (properties) => emit("subscription_checked", properties),
    assistantDisconnected: () => emit("assistant_disconnected", {}),
    onboarding: ({ event, properties }) => emit(event, properties as never),
    import: ({ event, properties }) => emit(event, properties as never),
  };
}
