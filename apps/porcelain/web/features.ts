import { locales } from "@quintal/i18n/locales";
import { translator } from "@porcelain/i18n";
import { startingPointMap } from "@quintal/api/client/local";
import { viewNames, views } from "./src/features/topic/views.ts";
import { startingPoints } from "./testing/starting-points.ts";

export function features() {
  return {
    startingPoints: startingPointMap(startingPoints),
    screens: Object.fromEntries(
      views.map((view) => [
        view,
        {
          path: `/topics/<id>/${view}`,
          tabs: Object.fromEntries(
            locales.map((locale) => [locale, translator(locale)(viewNames[view])]),
          ),
        },
      ]),
    ),
    languages: [...locales],
  };
}
