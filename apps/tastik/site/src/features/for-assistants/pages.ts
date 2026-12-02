import { translator, type Locale } from "@tastik/i18n";
import { pricing } from "../../prices.ts";
import { pagePath, otherLocale } from "../../site.ts";
import { examples } from "../try-a-list/examples.ts";
import { listTypes, openList, total, type Item, type List } from "../try-a-list/list.ts";

export function markdownPath(locale: Locale): string {
  return locale === "en" ? "/index.md" : `/${locale}.md`;
}

function row(entry: Item, locale: Locale): string {
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  switch (entry.type) {
    case "simple":
      return `- [${entry.done ? "x" : " "}] ${entry.name}`;
    case "stepper":
    case "calculator":
      return `- [${entry.done ? "x" : " "}] ${entry.name}: ${number.format(entry.value)}`;
    case "kanban":
      return `- ${entry.name} (${t(`try.stage.${entry.stage}`)})`;
  }
}

function example(list: List, locale: Locale): string[] {
  const t = translator(locale);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return [
    `### ${t(`try.kind.${list.type}`)}`,
    "",
    list.note,
    "",
    `${list.name}:`,
    "",
    ...list.items.map((entry) => row(entry, locale)),
    ...(list.total ? [`- ${t("try.total")}: ${number.format(total(list))}`] : []),
    "",
  ];
}

export function homeMarkdown(locale: Locale, site: URL): string {
  const t = translator(locale);
  const price = pricing(locale);
  const seeds = examples(t);
  const other = otherLocale(locale);
  return [
    `# ${t("meta.title")}`,
    "",
    `> ${t("hero.soon")}.`,
    "",
    `## ${t("hero.title")}`,
    "",
    t("hero.lead"),
    "",
    `## ${t("md.kinds")}`,
    "",
    ...listTypes.flatMap((type) => example(openList(type, seeds[type]), locale)),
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
    `## ${t("price.title")}`,
    "",
    t("price.yearly", { price: price.yearly }),
    t("price.weekly", { price: price.weekly }),
    "",
    `- ${t("price.feature.kinds")}`,
    `- ${t("price.feature.widgets")}`,
    `- ${t("price.feature.siri")}`,
    `- ${t("price.feature.devices")}`,
    `- ${t("price.feature.share")}`,
    `- ${t("price.feature.assistant")}`,
    "",
    t("price.pro"),
    "",
    t("price.where"),
    "",
    `## ${t("md.links")}`,
    "",
    `- [${t("nav.language")}](${new URL(markdownPath(other), site).href})`,
    `- [${t("nav.home")}](${new URL(pagePath(locale, "home"), site).href})`,
    "",
    t("footer.publisher"),
    "",
  ].join("\n");
}
