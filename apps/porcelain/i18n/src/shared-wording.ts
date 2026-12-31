import { accountWording } from "@quintal/auth/wording";
import { desktopWording } from "@quintal/desktop/wording";
import { joinWording } from "@quintal/i18n";
import { notificationWording } from "@quintal/integrations/wording";
import { macWording, siteWording } from "@quintal/landing/wording";
import { onboardingWording } from "@quintal/onboarding/wording";
import { screenWording } from "@quintal/ui/wording";

const name = "Porcelain";

export const sharedWording = joinWording(
  accountWording(name),
  desktopWording(name),
  notificationWording,
  onboardingWording(name),
  screenWording,
  macWording(name),
  siteWording(name),
);
