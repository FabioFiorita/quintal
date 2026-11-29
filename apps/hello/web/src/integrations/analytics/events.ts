type Screen = "greetings";

interface AnalyticsEvents {
  screen_viewed: { screen: Screen };
  greeting_created: { screen: Screen };
  greetings_exported: { screen: Screen; count: number };
  error_caught: { boundary: "app_root" };
}

type Entry<Name extends keyof AnalyticsEvents> = {
  event: Name;
  properties: AnalyticsEvents[Name];
};

export type AnalyticsEntry = {
  [Name in keyof AnalyticsEvents]: Entry<Name>;
}[keyof AnalyticsEvents];

type NamedEvent = Exclude<keyof AnalyticsEvents, "screen_viewed" | "error_caught">;

type EventArguments = {
  [Name in NamedEvent]: [name: Name, properties: AnalyticsEvents[Name]];
}[NamedEvent];

export interface Analytics {
  screenViewed(screen: Screen): void;
  event(...args: EventArguments): void;
  errorCaught(context: AnalyticsEvents["error_caught"]): void;
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  return {
    screenViewed: (screen) => record({ event: "screen_viewed", properties: { screen } }),
    event: (...[event, properties]) => {
      if (event === "greeting_created") {
        record({ event, properties: { screen: properties.screen } });
      } else {
        record({ event, properties: { screen: properties.screen, count: properties.count } });
      }
    },
    errorCaught: ({ boundary }) => record({ event: "error_caught", properties: { boundary } }),
  };
}
