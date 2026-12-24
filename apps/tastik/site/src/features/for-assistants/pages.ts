import { homeMarkdown } from "@quintal/landing/pages";
import { sitePath } from "@tastik/i18n/site";
import { translator, type Locale, itemPrices, numbers } from "@tastik/i18n";
import { onAppStore } from "../../site.ts";
import { landing } from "../home/landing.ts";
import { choiceKinds, examples, listChoices } from "../try-a-list/examples.ts";
import { listTotal } from "@tastik/contracts";
import { listTypes, openList, type Item, type List } from "../try-a-list/list.ts";

function row(entry: Item, locale: Locale): string {
  const t = translator(locale);
  const number = numbers(locale);
  switch (entry.kind) {
    case "simple":
      return `- [${entry.done ? "x" : " "}] ${entry.name}`;
    case "stepper":
      return `- [${entry.done ? "x" : " "}] ${entry.name}: ${number(entry.value)}`;
    case "calculator":
      return `- [${entry.done ? "x" : " "}] ${entry.name}: ${itemPrices(locale)(entry)}`;
    case "kanban":
      return `- ${entry.name} (${t(`try.stage.${entry.stage}`)})`;
  }
}

function example(heading: string, list: List, locale: Locale): string {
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
  ].join("\n");
}

export function homePage(locale: Locale, origin: URL, released = onAppStore): string {
  const t = translator(locale);
  const seeds = examples(t);
  const { start, elsewhere, note, plans, questions } = landing(locale, released);
  return homeMarkdown({
    origin,
    locale,
    translate: t,
    actions: [start, ...elsewhere],
    note,
    sections: [
      {
        title: t("try.choices"),
        lines: [
          listChoices
            .map((choice) =>
              example(t(`try.${choice}`), openList(choiceKinds[choice], seeds[choice]), locale),
            )
            .join("\n\n"),
        ],
      },
      {
        title: t("kinds.title"),
        lines: [
          t("kinds.lead"),
          "",
          ...listTypes.map((type) => `- ${t(`try.kind.${type}`)}: ${t(`kinds.${type}.line`)}`),
        ],
      },
      { title: t("share.title"), lines: [`${t("share.strong")} ${t("share.lead")}`] },
      { title: t("smart.title"), lines: [t("smart.lead")] },
    ],
    plans,
    planNotes: [plans.where],
    questions,
    closing: [
      {
        title: t("assistant.title"),
        lines: [
          t("assistant.lead"),
          "",
          `- ${t("assistant.can.make")}`,
          `- ${t("assistant.can.change")}`,
          `- ${t("assistant.can.attach")}`,
          `- ${t("assistant.can.find")}`,
          "",
          t("assistant.promise"),
        ],
      },
    ],
    links: [{ label: t("nav.home"), path: sitePath(locale, "home") }],
  });
}
