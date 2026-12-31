import { locales } from "@quintal/i18n/locales";
import { z } from "zod";

export function webEventSchemas<const Screen extends string>(screens: readonly Screen[]) {
  return {
    screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  };
}
