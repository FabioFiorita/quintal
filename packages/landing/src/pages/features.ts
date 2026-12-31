import { locales, type Locale } from "@quintal/i18n/locales";
import { siteErrorContext, type LandingOffer, type SiteEvents } from "../contracts/index.ts";
import { pagePath } from "../contracts/site.ts";
import { markdownPath } from "./routes.ts";

export function siteFeatures<Page extends string, Action extends string, Choice extends string>({
  events,
  translator,
  pricing,
  language,
}: {
  events: SiteEvents<Page, Action, Choice>;
  translator: (locale: Locale) => (key: "hero.title") => string;
  pricing?: (locale: Locale) => { yearly: string; monthly: string };
  language: (locale: Locale) => {
    chips: Readonly<Record<string, unknown>>;
    actions: readonly LandingOffer[];
    sections?: readonly string[];
  };
}) {
  return {
    languages: Object.fromEntries(
      locales.map((locale) => {
        const { chips, actions, sections } = language(locale);
        return [
          locale,
          {
            pages: events.pages.map((page) => pagePath(locale, page)),
            markdown: markdownPath(locale),
            headline: translator(locale)("hero.title"),
            chips,
            callsToAction: Object.fromEntries(
              actions.map(({ label, href }) => [label, href ?? null]),
            ),
            ...(sections ? { sections } : {}),
            ...(pricing ? { prices: pricing(locale) } : {}),
          },
        ];
      }),
    ),
    forAssistants: ["/llms.txt", ...locales.map(markdownPath)],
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
