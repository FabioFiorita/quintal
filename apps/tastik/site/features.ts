import { sitePages, sitePath } from "@tastik/i18n/site";
import { locales, translator, pricing } from "@tastik/i18n";
import { markdownPath } from "./src/features/for-assistants/pages.ts";
import { landing } from "./src/features/home/landing.ts";
import { choiceKinds, examples, listChoices } from "./src/features/try-a-list/examples.ts";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "./src/integrations/error-reporting/reports.ts";

export function features() {
  return {
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        const lists = examples(t);
        return [
          locale,
          {
            pages: sitePages.map((page) => sitePath(locale, page)),
            markdown: markdownPath(locale),
            headline: t("hero.title"),
            chips: Object.fromEntries(
              listChoices.map((choice) => [
                t(`try.${choice}`),
                {
                  kind: t(`try.kind.${choiceKinds[choice]}`),
                  list: lists[choice].name,
                  rows: lists[choice].items.map((item) => item.name),
                },
              ]),
            ),
            callsToAction: Object.fromEntries(
              [landing(locale).start, ...landing(locale).elsewhere].map((action) => [
                action.label,
                action.href,
              ]),
            ),
            prices: pricing(locale),
          },
        ];
      }),
    ),
    forAssistants: ["/llms.txt", ...locales.map(markdownPath)],
    analytics: Object.fromEntries(
      Object.entries(eventSchemas).map(([event, schema]) => [event, Object.keys(schema.shape)]),
    ),
    errorReports: Object.fromEntries(
      Object.entries(errorContextSchema.shape).map(([field, schema]) => [field, schema.options]),
    ),
  };
}
