import { z } from "zod";

const screen = z.literal("greetings");

const eventSchemas = {
  screen_viewed: z.object({ screen }),
  greeting_created: z.object({ screen }),
  greetings_exported: z.object({ screen, count: z.number() }),
  error_caught: z.object({ boundary: z.literal("app_root") }),
};

type EventName = keyof typeof eventSchemas;
type AnalyticsEvents = { [Name in EventName]: z.infer<(typeof eventSchemas)[Name]> };

export type AnalyticsEntry = {
  [Name in EventName]: { event: Name; properties: AnalyticsEvents[Name] };
}[EventName];

type NamedEvent = Exclude<EventName, "screen_viewed" | "error_caught">;
type EventArguments = {
  [Name in NamedEvent]: [name: Name, properties: AnalyticsEvents[Name]];
}[NamedEvent];

export interface Analytics {
  screenViewed(screen: AnalyticsEvents["screen_viewed"]["screen"]): void;
  event(...args: EventArguments): void;
  errorCaught(context: AnalyticsEvents["error_caught"]): void;
}

export function declaredProperties(event: string, properties: unknown) {
  if (!Object.hasOwn(eventSchemas, event)) return;
  const result = eventSchemas[event as EventName].safeParse(properties);
  return result.success ? result.data : undefined;
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  function emit<Name extends EventName>(event: Name, properties: AnalyticsEvents[Name]) {
    record({ event, properties: eventSchemas[event].parse(properties) } as AnalyticsEntry);
  }

  return {
    screenViewed: (screen) => emit("screen_viewed", { screen }),
    event: (...[event, properties]) => emit(event, properties),
    errorCaught: (context) => emit("error_caught", context),
  };
}
