import type { EventAnalytics } from "@quintal/integrations/analytics";
import { importEventSchemas } from "@quintal/import/contracts";
import { onboardingEventSchemas } from "@quintal/onboarding/contracts";
import { phonePurchaseEventSchemas } from "@quintal/subscriptions/contracts";
import { listKinds } from "@tastik/contracts";
import { locales } from "@quintal/i18n/locales";
import { z } from "zod";

export const screens = [
  "sign-in",
  "verify-email",
  "lists",
  "search",
  "list",
  "new-list",
  "edit-list",
  "edit-item",
  "organize",
  "tags",
  "members",
  "account",
  "onboarding",
  "paywall",
  "import",
] as const;
export type ScreenName = (typeof screens)[number];

export const eventSchemas = {
  screen_viewed: z.object({ screen: z.enum(screens), locale: z.enum(locales) }),
  list_created: z.object({ kind: z.enum(listKinds) }),
  invitation_sent: z.object({}),
  signed_in: z.object({}),
  ...phonePurchaseEventSchemas,
  assistant_disconnected: z.object({}),
  ...onboardingEventSchemas,
  ...importEventSchemas,
};

export type Analytics = EventAnalytics<typeof eventSchemas>;
