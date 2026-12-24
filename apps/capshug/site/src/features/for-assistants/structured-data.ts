import { softwareData } from "@quintal/landing/pages";
import { translator, type Locale } from "@capshug/i18n";
import { appStoreUrl, sitePath } from "@capshug/i18n/site";
import { onAppStore } from "../../site.ts";

export function structuredData(locale: Locale, origin: URL): string {
  return softwareData({
    origin,
    locale,
    path: sitePath,
    type: "MobileApplication",
    name: "Capshug",
    description: translator(locale)("meta.description"),
    category: "HealthApplication",
    systems: "iOS, iPadOS",
    image: "/capshug-icon.png",
    installUrl: onAppStore ? appStoreUrl : undefined,
  });
}
