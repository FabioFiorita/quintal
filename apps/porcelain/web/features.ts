import { locales } from "@quintal/i18n/locales";
import { startingPointMap } from "@quintal/api/client/local";
import { startingPoints } from "./testing/starting-points.ts";

export function features() {
  return {
    startingPoints: startingPointMap(startingPoints),
    screens: {
      review: { path: "/topics/<id>/review" },
      ask: { path: "/projects/<id>/ask" },
    },
    languages: [...locales],
  };
}
