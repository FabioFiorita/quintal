import { onboardingEventSchemas } from "@quintal/onboarding/contracts";
import { aiFeatures } from "@tastik/client";
import { assistantScopes, listKinds } from "@tastik/contracts";
import { z } from "zod";
import { screens } from "../../screens.ts";
import { purchaseEventSchemas } from "@quintal/subscriptions/contracts";
import { webEventSchemas } from "@quintal/web/events";

export const eventSchemas = {
  ...webEventSchemas(screens),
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
