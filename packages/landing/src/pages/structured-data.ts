import type { Locale } from "@quintal/i18n/locales";
import { pagePath } from "../contracts/site.ts";

export function softwareData({
  origin,
  locale,
  type,
  name,
  description,
  category,
  systems,
  image,
  installUrl,
}: {
  origin: URL;
  locale: Locale;
  type: "SoftwareApplication" | "MobileApplication";
  name: string;
  description: string;
  category: string;
  systems: string;
  image: string;
  installUrl?: string;
}): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": type,
    name,
    description,
    url: new URL(pagePath(locale, "home"), origin).href,
    inLanguage: locale,
    applicationCategory: category,
    operatingSystem: systems,
    installUrl,
    image: new URL(image, origin).href,
    author: { "@type": "Person", name: "Fábio Fiorita" },
  }).replaceAll("<", "\\u003c");
}
