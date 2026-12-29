import { accountWording } from "@quintal/auth/wording";
import { joinWording } from "@quintal/i18n";
import { siteWording } from "@quintal/landing/wording";
import { screenWording } from "@quintal/ui/wording";

export const sharedWording = joinWording(
  accountWording("Porcelain"),
  screenWording,
  siteWording("Porcelain"),
);
