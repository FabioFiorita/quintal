import { locales } from "@quintal/i18n/locales";
import { onboardingEventSchemas } from "@quintal/onboarding/contracts";
import { z } from "zod";

const accountScreens = ["onboarding", "sign-in", "verify-email", "account"] as const;

export function appEventSchemas<const Screen extends string>(screens: readonly Screen[]) {
  return {
    screen_viewed: z.object({
      screen: z.enum([...accountScreens, ...screens]),
      locale: z.enum(locales),
    }),
    signed_in: z.object({}),
    ...onboardingEventSchemas,
  };
}

export type AppEventSchemas = ReturnType<typeof appEventSchemas<never>>;
