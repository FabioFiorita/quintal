import {
  isDone,
  listTotal,
  stages,
  type Item,
  type ListDetail,
  type Stage,
  visibleItems,
} from "@tastik/contracts";
import { itemPrices, numbers, type Locale, type Translate } from "@tastik/i18n";

type MarkdownWording = ReturnType<typeof wordingFor>;

function wordingFor(t: Translate, locale: Locale) {
  return {
    stages: {
      todo: t("try.stage.todo"),
      doing: t("try.stage.doing"),
      done: t("try.stage.done"),
    } satisfies Record<Stage, string>,
    tag: t("copyList.tag"),
    total: t("try.total"),
    number: numbers(locale),
    price: itemPrices(locale),
  };
}

function value(item: Item, wording: MarkdownWording): string | undefined {
  switch (item.kind) {
    case "stepper":
      return wording.number(item.count);
    case "calculator":
      return wording.price(item);
    case "kanban":
      return wording.stages[item.stage];
    case "simple":
      return undefined;
  }
}

function itemLines(item: Item, list: ListDetail, wording: MarkdownWording, onBoard: boolean) {
  const shown = onBoard ? undefined : value(item, wording);
  const lines = [`- [${isDone(item) ? "x" : " "}] ${item.name}${shown ? `: ${shown}` : ""}`];
  const tag = list.tags.find(({ id }) => id === item.tagId);
  if (tag) lines.push(`  - ${wording.tag}: ${tag.name}`);
  const notes = item.notes.trim();
  if (notes !== "") {
    const [first, ...rest] = notes.split(/\r?\n/).map((line) => line.trimEnd());
    lines.push(`  - ${first}`, ...rest.map((line) => (line === "" ? "" : `    ${line}`)));
  }
  if (item.url !== null) lines.push(`  - ${item.url}`);
  return lines;
}

export function listAsMarkdown(list: ListDetail, t: Translate, locale: Locale): string {
  const wording = wordingFor(t, locale);
  const items = visibleItems(list.items, list.preferences);
  const blocks = [[`# ${list.name}`]];
  if (list.kind === "kanban") {
    for (const stage of stages) {
      const cards = items.filter((item) => item.kind === "kanban" && item.stage === stage);
      if (cards.length === 0) continue;
      blocks.push([`## ${wording.stages[stage]}`]);
      blocks.push(cards.flatMap((card) => itemLines(card, list, wording, true)));
    }
  } else if (items.length > 0) {
    blocks.push(items.flatMap((item) => itemLines(item, list, wording, false)));
  }
  if (list.showTotal && list.items.some((item) => item.kind === "calculator")) {
    blocks.push([
      `${wording.total}: ${wording.price({ amount: listTotal(list.items), count: 1 })}`,
    ]);
  }
  return blocks.map((lines) => lines.join("\n")).join("\n\n");
}
