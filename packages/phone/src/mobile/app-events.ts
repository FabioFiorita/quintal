import { locales } from "@quintal/i18n/locales";
import { z } from "zod";

const accountScreens = ["sign-in", "verify-email", "account"] as const;

export function appEventSchemas<const Screen extends string>(screens: readonly Screen[]) {
  return {
    screen_viewed: z.object({
      screen: z.enum([...accountScreens, ...screens]),
      locale: z.enum(locales),
    }),
    signed_in: z.object({}),
  };
}

export type AppEventSchemas = ReturnType<typeof appEventSchemas<never>>;
