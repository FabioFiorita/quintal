import { aiWording } from "@quintal/ai/wording";
import { widgetWording } from "@quintal/apple/wording";
import { accountWording } from "@quintal/auth/wording";
import { desktopWording } from "@quintal/desktop/wording";
import { joinWording } from "@quintal/i18n";
import { importWording } from "@quintal/import/wording";
import { macWording, siteWording } from "@quintal/landing/wording";
import { onboardingWording } from "@quintal/onboarding/wording";
import { subscriptionWording } from "@quintal/subscriptions/wording";
import { screenWording } from "@quintal/ui/wording";

const name = "Tastik";

export const sharedWording = joinWording(
  accountWording(name),
  aiWording,
  desktopWording(name),
  importWording(name),
  onboardingWording(name),
  screenWording,
  macWording(name),
  siteWording(name),
  subscriptionWording(name),
  widgetWording(name),
);
