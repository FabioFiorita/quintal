import { sitePath } from "@capshug/i18n/site";
import { translator, type Locale } from "@capshug/i18n";
import { otherLocale } from "../../site.ts";
import { landing } from "../home/landing.ts";
import { scheduleChoices } from "../try-a-schedule/schedule.ts";

export function markdownPath(locale: Locale): string {
  return locale === "en" ? "/index.md" : `/${locale}.md`;
}

export function homeMarkdown(locale: Locale, site: URL): string {
  const t = translator(locale);
  const other = otherLocale(locale);
  const page = landing(locale);
  const { plans } = page;
  return [
    `# ${t("meta.title")}`,
    "",
    `> ${t("meta.description")}`,
    "",
    `## ${t("hero.title")}`,
    "",
    t("hero.lead"),
    "",
    `[${page.download.label}](${page.download.href})`,
    "",
    page.note,
    "",
    `## ${t("schedule.kind")}`,
    "",
    ...scheduleChoices.map((choice) => `- ${t(`try.${choice}`)}: ${t(`try.${choice}.note`)}`),
    "",
    `## ${t("remind.title")}`,
    "",
    t("remind.lead"),
    "",
    `## ${t("catalog.title")}`,
    "",
    t("catalog.lead"),
    "",
    `## ${t("packs.title")}`,
    "",
    t("packs.lead"),
    "",
    `## ${plans.title}`,
    "",
    `- ${plans.yearly.name}: ${plans.yearly.price}. ${plans.yearly.perMonth}. ${plans.yearly.badge}.`,
    `- ${plans.monthly.name}: ${plans.monthly.price}. ${plans.monthly.note}.`,
    "",
    plans.includes.title,
    "",
    ...plans.includes.features.map((feature) => `- ${feature}`),
    "",
    `### ${plans.trial.title}`,
    "",
    ...plans.trial.steps.map((step) => `- ${step.when}: ${step.what}`),
    "",
    plans.cancel,
    "",
    plans.where,
    "",
    `## ${t("faq.title")}`,
    "",
    ...page.questions.flatMap((entry) => [`### ${entry.question}`, "", entry.answer, ""]),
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
