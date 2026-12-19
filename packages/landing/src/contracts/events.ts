import { z } from "zod";
import { siteLocales, type SiteLocale } from "./locales.ts";

export const callToActionPlaces = ["hero", "price", "final", "sticky"] as const;
export type CallToActionPlace = (typeof callToActionPlaces)[number];

export interface CallToActionClick<Action extends string = string> {
  place: CallToActionPlace;
  action: Action;
}

export interface SiteAnalytics<Page extends string, Action extends string, Choice extends string> {
  pageViewed(view: { page: Page; locale: SiteLocale }): void;
  callToActionClicked(click: CallToActionClick<Action>): void;
  heroChoiceChosen(choice: Choice): void;
}

export function siteErrorContext<const Page extends string>(pages: readonly Page[]) {
  return z.object({ where: z.enum(["page", "promise"]), page: z.enum(pages) });
}

export function defineSiteEvents<
  const Page extends string,
  const Action extends string,
  const Choice extends string,
>({
  pages,
  actions,
  choices,
}: {
  pages: readonly Page[];
  actions: readonly Action[];
  choices: readonly Choice[];
}) {
  const eventSchemas = {
    page_viewed: z.object({ page: z.enum(pages), locale: z.enum(siteLocales) }),
    call_to_action_clicked: z.object({
      place: z.enum(callToActionPlaces),
      action: z.enum(actions),
    }),
    hero_choice_chosen: z.object({ choice: z.enum(choices) }),
  };
  type Schemas = typeof eventSchemas;
  type Entry = {
    [Name in keyof Schemas]: { event: Name; properties: z.infer<Schemas[Name]> };
  }[keyof Schemas];

  function createAnalytics(record: (entry: Entry) => void): SiteAnalytics<Page, Action, Choice> {
    return {
      pageViewed: (view) =>
        record({ event: "page_viewed", properties: eventSchemas.page_viewed.parse(view) }),
      callToActionClicked: (click) =>
        record({
          event: "call_to_action_clicked",
          properties: eventSchemas.call_to_action_clicked.parse(click),
        }),
      heroChoiceChosen: (choice) =>
        record({
          event: "hero_choice_chosen",
          properties: eventSchemas.hero_choice_chosen.parse({ choice }),
        }),
    };
  }

  return { pages, actions, eventSchemas, createAnalytics };
}

export type SiteEvents<
  Page extends string,
  Action extends string,
  Choice extends string,
> = ReturnType<typeof defineSiteEvents<Page, Action, Choice>>;
