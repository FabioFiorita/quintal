import { signInFailedSchema } from "@quintal/auth/contracts";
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
    sign_in_failed: signInFailedSchema,
    ...onboardingEventSchemas,
  };
}

export const notificationEventSchemas = {
  notifications_answered: z.object({ allowed: z.boolean() }),
};

export type AppEventSchemas = ReturnType<typeof appEventSchemas<never>>;
