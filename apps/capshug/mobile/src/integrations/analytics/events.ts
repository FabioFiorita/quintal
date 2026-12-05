import { reportPeriods } from "@capshug/contracts";
import { locales } from "@capshug/i18n/locales";
import { z } from "zod";

export const screens = [
  "sign-in",
  "today",
  "medicines",
  "ai-add",
  "add-medicine",
  "edit-medicine",
  "took-it",
  "refill",
  "correct-stock",
  "treatment-limit",
  "pause-until",
  "history",
  "reports",
  "edit-dose",
  "edit-refill",
  "account",
  "archived-medicines",
] as const;
export type ScreenName = (typeof screens)[number];

export const eventSchemas = {
  screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  signed_in: z.object({}),
  report_shared: z.object({ period: z.enum(reportPeriods), narrowed: z.boolean() }),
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
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  function emit<Name extends EventName>(event: Name, properties: Events[Name]) {
    record({ event, properties: eventSchemas[event].parse(properties) } as AnalyticsEntry);
  }

  return {
    screenViewed: (properties) => emit("screen_viewed", properties),
    signedIn: () => emit("signed_in", {}),
    reportShared: (properties) => emit("report_shared", properties),
  };
}
