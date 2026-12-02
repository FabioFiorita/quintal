import { appStoreUrl, copy, homePath, type Locale } from "../../copy.ts";

export function structuredData(locale: Locale, site: URL): string {
  const text = copy[locale];
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Tastik",
    description: text.meta.description,
    url: new URL(homePath(locale), site).href,
    inLanguage: locale,
    applicationCategory: "ProductivityApplication",
    operatingSystem: "iOS, iPadOS, macOS, Web",
    installUrl: appStoreUrl,
    image: new URL("/tastik-icon.png", site).href,
    author: { "@type": "Person", name: "Fábio Fiorita" },
  }).replaceAll("<", "\\u003c");
}
