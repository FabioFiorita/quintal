import { listKinds } from "@tastik/contracts";
import { locales } from "@tastik/i18n/locales";
import { z } from "zod";

export const screens = [
  "sign-in",
  "lists",
  "search",
  "list",
  "new-list",
  "edit-list",
  "edit-item",
  "new-item",
  "tags",
  "account",
  "paywall",
] as const;
export type ScreenName = (typeof screens)[number];

export const eventSchemas = {
  screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  list_created: z.object({ kind: z.enum(listKinds) }),
  signed_in: z.object({}),
  subscribed: z.object({ period: z.enum(["yearly", "weekly"]) }),
};

type EventName = keyof typeof eventSchemas;
type Events = { [Name in EventName]: z.infer<(typeof eventSchemas)[Name]> };

export type AnalyticsEntry = {
  [Name in EventName]: { event: Name; properties: Events[Name] };
}[EventName];

export interface Analytics {
  screenViewed(properties: Events["screen_viewed"]): void;
  listCreated(kind: Events["list_created"]["kind"]): void;
  signedIn(): void;
  subscribed(period: Events["subscribed"]["period"]): void;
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
    screenViewed: (properties) => emit("screen_viewed", properties),
    listCreated: (kind) => emit("list_created", { kind }),
    signedIn: () => emit("signed_in", {}),
    subscribed: (period) => emit("subscribed", { period }),
  };
}
