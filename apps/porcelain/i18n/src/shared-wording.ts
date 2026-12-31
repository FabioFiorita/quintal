import { accountWording } from "@quintal/auth/wording";
import { joinWording } from "@quintal/i18n";
import { onboardingWording } from "@quintal/onboarding/wording";
import { screenWording } from "@quintal/ui/wording";

const name = "Porcelain";

export const sharedWording = joinWording(
  accountWording(name),
  onboardingWording(name),
  screenWording,
);
