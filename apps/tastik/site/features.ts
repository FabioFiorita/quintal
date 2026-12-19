import { siteFeatures } from "@quintal/landing/pages";
import { pricing, translator } from "@tastik/i18n";
import { sitePath } from "@tastik/i18n/site";
import { landing } from "./src/features/home/landing.ts";
import { choiceKinds, examples, listChoices } from "./src/features/try-a-list/examples.ts";
import { siteEvents } from "./src/integrations/analytics/events.ts";

export function features() {
  return siteFeatures({
    events: siteEvents,
    path: sitePath,
    translator,
    pricing,
    language: (locale) => {
      const t = translator(locale);
      const lists = examples(t);
      const { start, elsewhere } = landing(locale);
      return {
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
        actions: [start, ...elsewhere],
      };
    },
  });
}
