import { accountWording } from "@quintal/auth/wording";
import { joinWording } from "@quintal/i18n";
import { screenWording } from "@quintal/ui/wording";

export const sharedWording = joinWording(accountWording("Porcelain"), screenWording);
