import { onboardingEventSchemas, type OnboardingEvent } from "@quintal/onboarding/contracts";
import { assistantScopes, listKinds } from "@tastik/contracts";
import { locales } from "@quintal/i18n/locales";
import { z } from "zod";
import { screens } from "../../screens.ts";
import { planPeriods } from "@quintal/subscriptions/contracts";

export const eventSchemas = {
  screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  list_created: z.object({ kind: z.enum(listKinds) }),
  invitation_sent: z.object({}),
  purchase_started: z.object({ period: z.enum(planPeriods) }),
  purchase_completed: z.object({ period: z.enum(planPeriods), free_trial: z.boolean() }),
  subscription_checked: z.object({ active: z.boolean() }),
  assistant_connected: z.object({ scope: z.enum(assistantScopes) }),
  assistant_disconnected: z.object({}),
  ...onboardingEventSchemas,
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
  purchaseStarted(properties: Events["purchase_started"]): void;
  purchaseCompleted(properties: Events["purchase_completed"]): void;
  subscriptionChecked(properties: Events["subscription_checked"]): void;
  assistantConnected(properties: Events["assistant_connected"]): void;
  assistantDisconnected(): void;
  onboarding(event: OnboardingEvent): void;
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  function emit<Name extends EventName>(event: Name, properties: Events[Name]) {
    record({ event, properties: eventSchemas[event].parse(properties) } as AnalyticsEntry);
  }

  return {
    screenViewed: (properties) => emit("screen_viewed", properties),
    listCreated: (kind) => emit("list_created", { kind }),
    invitationSent: () => emit("invitation_sent", {}),
    purchaseStarted: (properties) => emit("purchase_started", properties),
    purchaseCompleted: (properties) => emit("purchase_completed", properties),
    subscriptionChecked: (properties) => emit("subscription_checked", properties),
    assistantConnected: (properties) => emit("assistant_connected", properties),
    assistantDisconnected: () => emit("assistant_disconnected", {}),
    onboarding: ({ event, properties }) => emit(event, properties as never),
  };
}
