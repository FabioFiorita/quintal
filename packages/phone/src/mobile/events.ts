import { locales } from "@quintal/i18n/locales";
import { importEventSchemas } from "@quintal/import/contracts";
import { onboardingEventSchemas } from "@quintal/onboarding/contracts";
import { phonePurchaseEventSchemas } from "@quintal/subscriptions/contracts";
import { z } from "zod";

const sharedScreens = [
  "sign-in",
  "verify-email",
  "onboarding",
  "paywall",
  "import",
  "account",
] as const;

export function phoneEventSchemas<const Screen extends string>(appScreens: readonly Screen[]) {
  return {
    screen_viewed: z.object({
      screen: z.enum([...sharedScreens, ...appScreens]),
      locale: z.enum(locales),
    }),
    signed_in: z.object({}),
    ...phonePurchaseEventSchemas,
    ...onboardingEventSchemas,
    ...importEventSchemas,
  };
}

export type PhoneEventSchemas = ReturnType<typeof phoneEventSchemas<never>>;
