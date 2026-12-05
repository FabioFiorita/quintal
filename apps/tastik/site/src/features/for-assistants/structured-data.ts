import { sitePath } from "@tastik/i18n/site";
import { translator, type Locale } from "@tastik/i18n";

export function structuredData(locale: Locale, site: URL): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Tastik",
    description: translator(locale)("meta.description"),
    url: new URL(sitePath(locale, "home"), site).href,
    inLanguage: locale,
    applicationCategory: "ProductivityApplication",
    operatingSystem: "iOS, iPadOS, macOS, Web",
    image: new URL("/tastik-icon.png", site).href,
    author: { "@type": "Person", name: "Fábio Fiorita" },
  }).replaceAll("<", "\\u003c");
}
