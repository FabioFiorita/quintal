import { softwareData } from "@quintal/landing/pages";
import { translator, type Locale } from "@porcelain/i18n";
import { androidReleased } from "@porcelain/i18n/site";

const systems = androidReleased ? "macOS, iOS, Android, Linux, Web" : "macOS, iOS, Linux, Web";

export function structuredData(locale: Locale, origin: URL): string {
  return softwareData({
    origin,
    locale,
    type: "SoftwareApplication",
    name: "Porcelain",
    description: translator(locale)("meta.description"),
    category: "DeveloperApplication",
    systems,
    image: "/porcelain-icon.png",
  });
}
