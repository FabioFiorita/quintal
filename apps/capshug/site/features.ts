import { appStoreUrl, sitePages, sitePath } from "@capshug/i18n/site";
import { locales, translator, pricing } from "@capshug/i18n";
import { markdownPath } from "./src/features/for-assistants/pages.ts";
import { landing } from "./src/features/home/landing.ts";
import { scheduleChoices } from "./src/features/try-a-schedule/schedule.ts";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "./src/integrations/error-reporting/reports.ts";

export function features() {
  return {
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        const page = landing(locale);
        return [
          locale,
          {
            pages: sitePages.map((page) => sitePath(locale, page)),
            markdown: markdownPath(locale),
            headline: t("hero.title"),
            chips: Object.fromEntries(
              scheduleChoices.map((choice) => [t(`try.${choice}`), t(`try.${choice}.name`)]),
            ),
            callsToAction: { [page.download.label]: page.download.href },
            sections: [t("remind.title"), t("catalog.title"), t("packs.title")],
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
