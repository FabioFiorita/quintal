import { aiWording } from "@quintal/ai/wording";
import { widgetWording } from "@quintal/apple/wording";
import { accountWording } from "@quintal/auth/wording";
import { joinWording } from "@quintal/i18n";
import { importWording } from "@quintal/import/wording";
import { siteWording } from "@quintal/landing/wording";
import { notificationWording } from "@quintal/integrations/wording";
import { onboardingWording } from "@quintal/onboarding/wording";
import { subscriptionWording } from "@quintal/subscriptions/wording";
import { screenWording } from "@quintal/ui/wording";

const name = "Capshug";

export const sharedWording = joinWording(
  accountWording(name),
  aiWording,
  importWording(name),
  notificationWording,
  onboardingWording(name),
  screenWording,
  siteWording(name),
  subscriptionWording(name),
  widgetWording(name),
);
