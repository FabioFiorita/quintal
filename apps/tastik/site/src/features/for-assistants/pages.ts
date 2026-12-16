import { sitePath } from "@tastik/i18n/site";
import { translator, type Locale, numbers } from "@tastik/i18n";
import { otherLocale } from "../../site.ts";
import { landing } from "../home/landing.ts";
import { choiceKinds, examples, listChoices } from "../try-a-list/examples.ts";
import { listTotal } from "@tastik/contracts";
import { listTypes, openList, type Item, type List } from "../try-a-list/list.ts";

export function markdownPath(locale: Locale): string {
  return locale === "en" ? "/index.md" : `/${locale}.md`;
}

function row(entry: Item, locale: Locale): string {
  const t = translator(locale);
  const number = numbers(locale);
  switch (entry.kind) {
    case "simple":
      return `- [${entry.done ? "x" : " "}] ${entry.name}`;
    case "stepper":
      return `- [${entry.done ? "x" : " "}] ${entry.name}: ${number(entry.value)}`;
    case "calculator":
      return `- [${entry.done ? "x" : " "}] ${entry.name}: ${numbers(locale, "amount")(entry.amount)}`;
    case "kanban":
      return `- ${entry.name} (${t(`try.stage.${entry.stage}`)})`;
  }
}

function example(heading: string, list: List, locale: Locale): string[] {
  const t = translator(locale);
  return [
    `### ${heading} (${t(`try.kind.${list.type}`)})`,
    "",
    list.note,
    "",
    `${list.name}:`,
    "",
    ...list.items.map((entry) => row(entry, locale)),
    ...(list.total
      ? [`- ${t("try.total")}: ${numbers(locale, "amount")(listTotal(list.items))}`]
      : []),
    "",
  ];
}

export function homeMarkdown(locale: Locale, site: URL): string {
  const t = translator(locale);
  const seeds = examples(t);
  const other = otherLocale(locale);
  const page = landing(locale);
  const { plans } = page;
  const link = ({ label, href }: { label: string; href: string }) =>
    `[${label}](${new URL(href, site).href})`;
  return [
    `# ${t("meta.title")}`,
    "",
    `> ${t("meta.description")}`,
    "",
    `## ${t("hero.title")}`,
    "",
    t("hero.lead"),
    "",
    ...[page.start, ...page.elsewhere].map((entry) => `- ${link(entry)}`),
    "",
    page.note,
    "",
    `## ${t("try.choices")}`,
    "",
    ...listChoices.flatMap((choice) =>
      example(t(`try.${choice}`), openList(choiceKinds[choice], seeds[choice]), locale),
    ),
    `## ${t("kinds.title")}`,
    "",
    t("kinds.lead"),
    "",
    ...listTypes.map((type) => `- ${t(`try.kind.${type}`)}: ${t(`kinds.${type}.line`)}`),
    "",
    `## ${t("share.title")}`,
    "",
    `${t("share.strong")} ${t("share.lead")}`,
    "",
    `## ${t("smart.title")}`,
    "",
    t("smart.lead"),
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
    plans.where,
    "",
    `## ${t("faq.title")}`,
    "",
    ...page.questions.flatMap((entry) => [`### ${entry.question}`, "", entry.answer, ""]),
    `## ${t("assistant.title")}`,
    "",
    t("assistant.lead"),
    "",
    `- ${t("assistant.can.make")}`,
    `- ${t("assistant.can.change")}`,
    `- ${t("assistant.can.attach")}`,
    `- ${t("assistant.can.find")}`,
    "",
    t("assistant.promise"),
    "",
    `## ${t("md.links")}`,
    "",
    `- [${t("nav.language")}](${new URL(markdownPath(other), site).href})`,
    `- [${t("nav.home")}](${new URL(sitePath(locale, "home"), site).href})`,
    "",
    t("footer.publisher"),
    "",
  ].join("\n");
}
