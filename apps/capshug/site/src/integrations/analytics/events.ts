import { sitePages } from "@capshug/i18n/site";
import { locales } from "@capshug/i18n/locales";
import { landingEventSchemas, type CallToActionClick } from "@quintal/landing/contracts";
import { z } from "zod";
import { scheduleChoices } from "../../features/try-a-schedule/schedule.ts";

export const callsToAction = ["app_store"] as const;

export const eventSchemas = {
  page_viewed: z.object({ page: z.enum(sitePages), locale: z.enum(locales) }),
  ...landingEventSchemas({ actions: callsToAction, choices: scheduleChoices }),
};

type EventName = keyof typeof eventSchemas;
type Events = { [Name in EventName]: z.infer<(typeof eventSchemas)[Name]> };

export type AnalyticsEntry = {
  [Name in EventName]: { event: Name; properties: Events[Name] };
}[EventName];

export interface Analytics {
  pageViewed(properties: Events["page_viewed"]): void;
  callToActionClicked(click: CallToActionClick<(typeof callsToAction)[number]>): void;
  heroChoiceChosen(choice: Events["hero_choice_chosen"]["choice"]): void;
}

export function createAnalytics(record: (entry: AnalyticsEntry) => void): Analytics {
  function emit<Name extends EventName>(event: Name, properties: Events[Name]) {
    record({ event, properties: eventSchemas[event].parse(properties) } as AnalyticsEntry);
  }

  return {
    pageViewed: (properties) => emit("page_viewed", properties),
    callToActionClicked: (click) => emit("call_to_action_clicked", click),
    heroChoiceChosen: (choice) => emit("hero_choice_chosen", { choice }),
  };
}
