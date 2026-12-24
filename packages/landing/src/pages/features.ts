import {
  siteErrorContext,
  siteLocales,
  type LandingOffer,
  type SiteEvents,
  type SiteLocale,
  type SitePath,
} from "../contracts/index.ts";
import { markdownPath } from "./home-markdown.ts";

export function siteFeatures<Page extends string, Action extends string, Choice extends string>({
  events,
  path,
  translator,
  pricing,
  language,
}: {
  events: SiteEvents<Page, Action, Choice>;
  path: SitePath<Page>;
  translator: (locale: SiteLocale) => (key: "hero.title") => string;
  pricing: (locale: SiteLocale) => { yearly: string; monthly: string };
  language: (locale: SiteLocale) => {
    chips: Readonly<Record<string, unknown>>;
    actions: readonly LandingOffer[];
    sections?: readonly string[];
  };
}) {
  return {
    languages: Object.fromEntries(
      siteLocales.map((locale) => {
        const { chips, actions, sections } = language(locale);
        return [
          locale,
          {
            pages: events.pages.map((page) => path(locale, page)),
            markdown: markdownPath(locale),
            headline: translator(locale)("hero.title"),
            chips,
            callsToAction: Object.fromEntries(
              actions.map(({ label, href }) => [label, href ?? null]),
            ),
            ...(sections ? { sections } : {}),
            prices: pricing(locale),
          },
        ];
      }),
    ),
    forAssistants: ["/llms.txt", ...siteLocales.map(markdownPath)],
    analytics: Object.fromEntries(
      Object.entries(events.eventSchemas).map(([event, schema]) => [
        event,
        Object.keys(schema.shape),
      ]),
    ),
    errorReports: Object.fromEntries(
      Object.entries(siteErrorContext(events.pages).shape).map(([field, schema]) => [
        field,
        schema.options,
      ]),
    ),
  };
}
