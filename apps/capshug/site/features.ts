import { appStoreUrl, sitePages, sitePath } from "@capshug/i18n/site";
import { locales, translator, pricing } from "@capshug/i18n";
import { markdownPath } from "./src/features/for-assistants/pages.ts";
import { highlights } from "./src/features/home/highlights.ts";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "./src/integrations/error-reporting/reports.ts";

export function features() {
  return {
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        return [
          locale,
          {
            pages: sitePages.map((page) => sitePath(locale, page)),
            markdown: markdownPath(locale),
            headline: t("hero.title"),
            highlights: highlights.map((highlight) => t(highlight.title)),
            prices: pricing(locale),
          },
        ];
      }),
    ),
    appStore: appStoreUrl,
    forAssistants: ["/llms.txt", ...locales.map(markdownPath)],
    analytics: Object.fromEntries(
      Object.entries(eventSchemas).map(([event, schema]) => [event, Object.keys(schema.shape)]),
    ),
    errorReports: Object.fromEntries(
      Object.entries(errorContextSchema.shape).map(([field, schema]) => [field, schema.options]),
    ),
  };
}
