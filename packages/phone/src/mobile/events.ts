import { importEventSchemas } from "@quintal/import/contracts";
import { onboardingEventSchemas } from "@quintal/onboarding/contracts";
import { phonePurchaseEventSchemas } from "@quintal/subscriptions/contracts";
import { appEventSchemas } from "./app-events.ts";

export function phoneEventSchemas<const Screen extends string>(screens: readonly Screen[]) {
  return {
    ...appEventSchemas(["onboarding", "paywall", "import", ...screens]),
    ...phonePurchaseEventSchemas,
    ...onboardingEventSchemas,
    ...importEventSchemas,
  };
}

export type PhoneEventSchemas = ReturnType<typeof phoneEventSchemas<never>>;
