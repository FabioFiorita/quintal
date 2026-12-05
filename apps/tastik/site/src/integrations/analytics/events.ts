import { sitePages } from "@tastik/i18n/site";
import { locales } from "@tastik/i18n/locales";
import { z } from "zod";
import { listTypes } from "../../features/try-a-list/list.ts";

export const eventSchemas = {
  page_viewed: z.object({ page: z.enum(sitePages), locale: z.enum(locales) }),
  list_kind_chosen: z.object({ kind: z.enum(listTypes) }),
};

type EventName = keyof typeof eventSchemas;
type Events = { [Name in EventName]: z.infer<(typeof eventSchemas)[Name]> };

export type AnalyticsEntry = {
  [Name in EventName]: { event: Name; properties: Events[Name] };
}[EventName];

export interface Analytics {
  pageViewed(properties: Events["page_viewed"]): void;
  kindChosen(kind: Events["list_kind_chosen"]["kind"]): void;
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
    kindChosen: (kind) => emit("list_kind_chosen", { kind }),
  };
}
