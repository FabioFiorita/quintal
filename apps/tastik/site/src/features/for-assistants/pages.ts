import {
  appIds,
  appStoreUrl,
  copy,
  homePath,
  locales,
  signInUrl,
  type Locale,
} from "../../copy.ts";
import { fill, pricing } from "../../prices.ts";
import { listTypes, openList, total, type Item, type List } from "../try-a-list/list.ts";

export function markdownPath(locale: Locale): string {
  return locale === "en" ? "/index.md" : `/${locale}.md`;
}

function row(entry: Item, locale: Locale, stageNames: Record<string, string>): string {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  switch (entry.type) {
    case "simple":
      return `- [${entry.done ? "x" : " "}] ${entry.name}`;
    case "stepper":
    case "calculator":
      return `- [${entry.done ? "x" : " "}] ${entry.name}: ${number.format(entry.value)}`;
    case "kanban":
      return `- ${entry.name} (${stageNames[entry.stage]})`;
  }
}

function example(list: List, locale: Locale): string[] {
  const text = copy[locale].tryList;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return [
    `### ${text.labels[list.type]}`,
    "",
    list.note,
    "",
    `${list.name}:`,
    "",
    ...list.items.map((entry) => row(entry, locale, text.stages)),
    ...(list.total ? [`- ${text.total}: ${number.format(total(list))}`] : []),
    "",
  ];
}

export function homeMarkdown(locale: Locale, site: URL): string {
  const text = copy[locale];
  const price = pricing(locale);
  const days = price.trialDays;
  const other = locales.find((each) => each !== locale) ?? "en";
  return [
    `# ${text.meta.title}`,
    "",
    `> ${text.meta.description}`,
    "",
    text.hero.lead,
    "",
    `## ${text.hero.mapLabel}`,
    "",
    ...appIds.map((id) => {
      const app = text.apps[id];
      return `- **${app.name}**: ${app.job}.${app.say === "" ? "" : ` ${app.say}`}`;
    }),
    "",
    `## ${text.tryList.title}`,
    "",
    ...listTypes.flatMap((type) => example(openList(type, text.tryList.examples[type]), locale)),
    `## ${text.assistant.title}`,
    "",
    text.assistant.lead,
    "",
    ...text.assistant.can.map((line) => `- ${line}`),
    "",
    text.assistant.promise,
    "",
    `## ${text.buy.title}`,
    "",
    fill(text.buy.lead, { days, price: price.yearly }),
    "",
    ...text.buy.features.map((line) => `- ${line}`),
    "",
    `- **${text.buy.yearly}**: ${fill(text.buy.fineYearly, { days, price: price.yearly })} ${fill(text.buy.yearlyNote, { saving: price.saving })}.`,
    `- **${text.buy.weekly}**: ${fill(text.buy.fineWeekly, { days, price: price.weekly })}`,
    "",
    text.buy.sample,
    "",
    `- [${text.buy.cta}](${appStoreUrl})`,
    `- [${text.nav.signIn}](${signInUrl})`,
    `- [${text.alternate.label}](${new URL(markdownPath(other), site).href})`,
    `- [${text.nav.home}](${new URL(homePath(locale), site).href})`,
    "",
    text.footer.publisher,
    "",
  ].join("\n");
}
