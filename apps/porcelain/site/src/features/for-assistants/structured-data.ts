import { softwareData } from "@quintal/landing/pages";
import { translator, type Locale } from "@porcelain/i18n";

export function structuredData(locale: Locale, origin: URL): string {
  return softwareData({
    origin,
    locale,
    type: "SoftwareApplication",
    name: "Porcelain",
    description: translator(locale)("meta.description"),
    category: "DeveloperApplication",
    systems: "macOS, iOS, Android, Linux, Web",
    image: "/porcelain-icon.png",
  });
}
