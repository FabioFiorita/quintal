import { locales, translator } from "@tastik/i18n";
import { markdownPath } from "./src/features/for-assistants/pages.ts";
import { examples } from "./src/features/try-a-list/examples.ts";
import { listTypes } from "./src/features/try-a-list/list.ts";
import { eventSchemas } from "./src/integrations/analytics/events.ts";
import { errorContextSchema } from "./src/integrations/error-reporting/reports.ts";
import { pricing } from "./src/prices.ts";
import { pagePath, pages } from "./src/site.ts";

export function features() {
  return {
    languages: Object.fromEntries(
      locales.map((locale) => {
        const t = translator(locale);
        const lists = examples(t);
        return [
          locale,
          {
            pages: pages.map((page) => pagePath(locale, page)),
            markdown: markdownPath(locale),
            headline: t("hero.title"),
            kinds: Object.fromEntries(
              listTypes.map((type) => [
                t(`try.kind.${type}`),
                { list: lists[type].name, rows: lists[type].items.map((item) => item.name) },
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
