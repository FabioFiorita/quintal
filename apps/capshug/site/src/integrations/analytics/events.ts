import { sitePages } from "@capshug/i18n/site";
import { locales } from "@capshug/i18n/locales";
import { z } from "zod";

export const eventSchemas = {
  page_viewed: z.object({ page: z.enum(sitePages), locale: z.enum(locales) }),
};

type EventName = keyof typeof eventSchemas;
type Events = { [Name in EventName]: z.infer<(typeof eventSchemas)[Name]> };

export type AnalyticsEntry = {
  [Name in EventName]: { event: Name; properties: Events[Name] };
}[EventName];

export interface Analytics {
  pageViewed(properties: Events["page_viewed"]): void;
}

export function declaredProperties(event: string, properties: unknown) {
  if (!Object.hasOwn(eventSchemas, event)) return;
  const result = eventSchemas[event as EventName].safeParse(properties);
  return result.success ? result.data : undefined;
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  function emit<Name extends EventName>(event: Name, properties: Events[Name]) {
    record({ event, properties: eventSchemas[event].parse(properties) } as AnalyticsEntry);
  }

  return {
    pageViewed: (properties) => emit("page_viewed", properties),
  };
}
