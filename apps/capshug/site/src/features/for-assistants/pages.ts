import { appStoreUrl, sitePath } from "@capshug/i18n/site";
import { translator, type Locale, pricing } from "@capshug/i18n";
import { otherLocale } from "../../site.ts";
import { highlights } from "../home/highlights.ts";

export function markdownPath(locale: Locale): string {
  return locale === "en" ? "/index.md" : `/${locale}.md`;
}

export function homeMarkdown(locale: Locale, site: URL): string {
  const t = translator(locale);
  const price = pricing(locale);
  const other = otherLocale(locale);
  return [
    `# ${t("meta.title")}`,
    "",
    `> ${t("meta.description")}`,
    "",
    `## ${t("hero.title")}`,
    "",
    t("hero.lead"),
    "",
    `[${t("hero.download")}](${appStoreUrl})`,
    "",
    `## ${t("features.title")}`,
    "",
    ...highlights.flatMap((highlight) => [`### ${t(highlight.title)}`, "", t(highlight.text), ""]),
    `## ${t("price.title")}`,
    "",
    `- ${t("paywall.yearlyTrial", { price: price.yearly })}`,
    `- ${t("paywall.monthly", { price: price.monthly })}`,
    "",
    t("price.cancel"),
    "",
    t("price.where"),
    "",
    `## ${t("md.links")}`,
    "",
    `- [${t("nav.language")}](${new URL(markdownPath(other), site).href})`,
    `- [${t("nav.home")}](${new URL(sitePath(locale, "home"), site).href})`,
    `- [${t("nav.privacy")}](${new URL(sitePath(locale, "privacy"), site).href})`,
    `- [${t("nav.terms")}](${new URL(sitePath(locale, "terms"), site).href})`,
    `- [${t("nav.support")}](${new URL(sitePath(locale, "support"), site).href})`,
    "",
    t("footer.publisher"),
    "",
  ].join("\n");
}
