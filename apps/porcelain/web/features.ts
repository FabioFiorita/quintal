import { locales } from "@quintal/i18n/locales";
import { pageErrorSchema } from "@quintal/integrations/web/error-context";
import { startingPointMap } from "@quintal/api/client/local";
import { eventSchemas } from "./src/integrations/events.ts";
import { screens } from "./src/screens.ts";
import { startingPoints } from "./testing/starting-points.ts";

export function features() {
  return {
    startingPoints: startingPointMap(startingPoints),
    screens: { review: { path: "/topics/<id>/review" } },
    languages: [...locales],
    analytics: Object.fromEntries(
      Object.entries(eventSchemas).map(([event, schema]) => [event, Object.keys(schema.shape)]),
    ),
    errorReports: pageErrorSchema(screens).toJSONSchema().properties,
  };
}
