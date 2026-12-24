import { locales } from "@quintal/i18n/locales";
import { z } from "zod";
import { visitSources } from "./source.ts";

export const callToActionPlaces = ["header", "hero", "price", "final", "sticky"] as const;
export type CallToActionPlace = (typeof callToActionPlaces)[number];

export interface CallToActionClick<Action extends string = string> {
  place: CallToActionPlace;
  action: Action;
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
    page_viewed: z.object({
      page: z.enum(pages),
      locale: z.enum(locales),
      source: z.enum(visitSources),
    }),
    call_to_action_clicked: z.object({
      place: z.enum(callToActionPlaces),
      action: z.enum(actions),
    }),
    hero_choice_chosen: z.object({ choice: z.enum(choices) }),
  };

  return { pages, actions, eventSchemas };
}

export type SiteEvents<
  Page extends string,
  Action extends string,
  Choice extends string,
> = ReturnType<typeof defineSiteEvents<Page, Action, Choice>>;
