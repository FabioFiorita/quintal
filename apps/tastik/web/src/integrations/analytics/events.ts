import type { EventAnalytics } from "@quintal/integrations/analytics";
import { onboardingEventSchemas } from "@quintal/onboarding/contracts";
import { aiFeatures } from "@tastik/client";
import { assistantScopes, listKinds } from "@tastik/contracts";
import { locales } from "@quintal/i18n/locales";
import { z } from "zod";
import { screens } from "../../screens.ts";
import { purchaseEventSchemas } from "@quintal/subscriptions/contracts";

export const eventSchemas = {
  screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  list_created: z.object({
    kind: z.enum(listKinds),
    created_via: z.enum(["manual", "describe"]),
  }),
  ai_used: z.object({ feature: z.enum(aiFeatures) }),
  invitation_sent: z.object({}),
  ...purchaseEventSchemas,
  assistant_connected: z.object({ scope: z.enum(assistantScopes) }),
  assistant_disconnected: z.object({}),
  ...onboardingEventSchemas,
};

export type Analytics = EventAnalytics<typeof eventSchemas>;
