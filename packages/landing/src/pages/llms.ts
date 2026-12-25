import { languageNames, locales, type Locale } from "@quintal/i18n/locales";
import type { SitePath } from "../contracts/index.ts";
import { markdownPath } from "./home-markdown.ts";

interface PlanPrices {
  yearly: string;
  monthly: string;
}

export function llmsText<Page extends string>({
  origin,
  name,
  translator,
  about,
  pricing,
  freeWeek,
  path,
  pages,
}: {
  origin: URL;
  name: string;
  translator: (locale: Locale) => (key: "meta.title" | "meta.description" | "hero.lead") => string;
  about: readonly string[];
  pricing: (locale: Locale) => PlanPrices;
  freeWeek: string;
  path: SitePath<Page | "home">;
  pages: readonly { page: Page; title: string; about: string }[];
}): string {
  const t = translator("en");
  const usd = pricing("en");
  const brl = pricing("pt-BR");
  const address = (locale: Locale, page: Page | "home") => new URL(path(locale, page), origin).href;
  return [
    `# ${name}`,
    "",
    `> ${t("meta.description")}`,
    "",
    t("hero.lead"),
    "",
    ...about,
    "",
    `Plans: ${usd.yearly} a year (${brl.yearly} in Brazil), with ${freeWeek}, or ${usd.monthly} a month (${brl.monthly} in Brazil).`,
    "",
    "## Pages",
    "",
    ...locales.map(
      (locale) =>
        `- [${translator(locale)("meta.title")}](${new URL(markdownPath(locale), origin).href}): the home page in ${languageNames[locale]}, also at ${address(locale, "home")}`,
    ),
    ...pages.map(
      ({ page, title, about: summary }) =>
        `- [${title}](${address("en", page)}): ${summary}; in Portuguese at ${address("pt-BR", page)}`,
    ),
    "",
  ].join("\n");
}
