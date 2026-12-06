import { appStoreUrl, sitePath } from "@capshug/i18n/site";
import { translator, type Locale } from "@capshug/i18n";

export function structuredData(locale: Locale, site: URL): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "MobileApplication",
    name: "Capshug",
    description: translator(locale)("meta.description"),
    url: new URL(sitePath(locale, "home"), site).href,
    inLanguage: locale,
    applicationCategory: "HealthApplication",
    operatingSystem: "iOS, iPadOS",
    installUrl: appStoreUrl,
    image: new URL("/capshug-icon.png", site).href,
    author: { "@type": "Person", name: "Fábio Fiorita" },
  }).replaceAll("<", "\\u003c");
}
