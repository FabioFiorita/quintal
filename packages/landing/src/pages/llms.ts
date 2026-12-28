import { languageNames, locales, type Locale } from "@quintal/i18n/locales";
import { pagePath } from "../contracts/site.ts";
import { markdownPath } from "./routes.ts";

interface PlanPrices {
  yearly: string;
  monthly: string;
}

function plansLine(pricing: (locale: Locale) => PlanPrices, freeWeek: string) {
  const usd = pricing("en");
  const brl = pricing("pt-BR");
  return `Plans: ${usd.yearly} a year (${brl.yearly} in Brazil), with ${freeWeek}, or ${usd.monthly} a month (${brl.monthly} in Brazil).`;
}

export function llmsText<Page extends string>({
  origin,
  name,
  translator,
  about,
  pricing,
  freeWeek,
  pages,
}: {
  origin: URL;
  name: string;
  translator: (locale: Locale) => (key: "meta.title" | "meta.description" | "hero.lead") => string;
  about: readonly string[];
  pricing?: (locale: Locale) => PlanPrices;
  freeWeek?: string;
  pages: readonly { page: Page; title: string; about: string }[];
}): string {
  const t = translator("en");
  const address = (locale: Locale, page: Page | "home") =>
    new URL(pagePath(locale, page), origin).href;
  return [
    `# ${name}`,
    "",
    `> ${t("meta.description")}`,
    "",
    t("hero.lead"),
    "",
    ...about,
    "",
    ...(pricing && freeWeek ? [plansLine(pricing, freeWeek), ""] : []),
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
