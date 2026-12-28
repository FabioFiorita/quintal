import { joinWording } from "@quintal/i18n";
import { siteWording } from "@quintal/landing/wording";
import { screenWording } from "@quintal/ui/wording";

export const sharedWording = joinWording(screenWording, siteWording("Porcelain"));
