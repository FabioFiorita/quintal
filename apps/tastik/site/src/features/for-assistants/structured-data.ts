import { softwareData } from "@quintal/landing/pages";
import { translator, type Locale } from "@tastik/i18n";
import { sitePath } from "@tastik/i18n/site";

export function structuredData(locale: Locale, origin: URL): string {
  return softwareData({
    origin,
    locale,
    path: sitePath,
    type: "SoftwareApplication",
    name: "Tastik",
    description: translator(locale)("meta.description"),
    category: "ProductivityApplication",
    systems: "iOS, iPadOS, Web",
    image: "/tastik-icon.png",
  });
}
