import { translator } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { softwareData } from "@quintal/landing/pages";

export const structuredData = (locale: Locale, origin: URL) =>
  softwareData({
    origin,
    locale,
    type: "SoftwareApplication",
    name: "Porcelain",
    description: translator(locale)("meta.description"),
    category: "DeveloperApplication",
    systems: "macOS, Linux",
    image: "/porcelain-icon.png",
  });
