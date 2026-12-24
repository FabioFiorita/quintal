import { softwareData } from "@quintal/landing/pages";
import { translator, type Locale } from "@tastik/i18n";
import { sitePath } from "@tastik/i18n/site";
import { onAppStore } from "../../site.ts";

export function structuredData(locale: Locale, origin: URL): string {
  return softwareData({
    origin,
    locale,
    path: sitePath,
    type: "SoftwareApplication",
    name: "Tastik",
    description: translator(locale)("meta.description"),
    category: "ProductivityApplication",
    systems: onAppStore ? "iOS, iPadOS, Web" : "Web",
    image: "/tastik-icon.png",
  });
}
