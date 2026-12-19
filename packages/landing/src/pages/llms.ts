import { siteLocales, type SiteLocale, type SitePath } from "../contracts/index.ts";
import { markdownPath } from "./home-markdown.ts";

const languageNames = {
  en: "English",
  "pt-BR": "Brazilian Portuguese",
} as const satisfies Record<SiteLocale, string>;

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
  translator: (
    locale: SiteLocale,
  ) => (key: "meta.title" | "meta.description" | "hero.lead") => string;
  about: readonly string[];
  pricing: (locale: SiteLocale) => PlanPrices;
  freeWeek: string;
  path: SitePath<Page | "home">;
  pages: readonly { page: Page; title: string; about: string }[];
}): string {
  const t = translator("en");
  const usd = pricing("en");
  const brl = pricing("pt-BR");
  const address = (locale: SiteLocale, page: Page | "home") =>
    new URL(path(locale, page), origin).href;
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
    ...siteLocales.map(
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
