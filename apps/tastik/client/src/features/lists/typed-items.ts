import { limits, noteAsItem, type ListKind, type NewItem } from "@tastik/contracts";

const numberWords = new Map(
  [
    "two three four five six seven eight nine ten eleven twelve",
    "dois três quatro cinco seis sete oito nove dez onze doze",
    "duas tres",
  ].flatMap((words) => words.split(" ").map((word, index) => [word, index + 2] as const)),
);
const numberWord = [...numberWords.keys()].join("|");
const and = "(?:and|e|&)";
const units =
  "kgs?|quilos?|kilos?|g|gr|gramas?|grams?|mg|ml|l|lt|litros?|lit(?:er|re)s?|lbs?|pounds?|oz|cm|mm|m|km|%";

const lineMark = /^\s*(?:[-*•–]|\d{1,3}[.)]|\[[ x]?\])\s+/i;
const comma = /;|,(?!\d)|(?<!\d),/;
const firstAnd = new RegExp(`^\\s*${and}\\s+`, "i");
const andBetween = new RegExp(`\\s+${and}\\s+`, "i");
const andBeforeNumber = new RegExp(`\\s+${and}\\s+(?=\\d|(?:${numberWord})\\s)`, "i");

const dozens = /^(?:(half a|meia)\s+|(?:a|one|uma)\s+)?(?:dozen|d[uú]zia de)\s+(.+)$/i;
const countFirst = new RegExp(
  `^(\\d{1,4}|${numberWord})\\s*[x×]?\\s+(?!(?:${units})(?:\\s|$))(.+)$`,
  "i",
);
const countLast = /^(.+?)\s*[x×]\s*(\d{1,4})$/i;

const money =
  "([-−+]?)\\s*(r\\$|us\\$|\\$|€|£)?\\s*(\\d[\\d.,]*)\\s*(reais|real|dollars?|bucks|euros?)?";
const times = "(?:(\\d{1,4}(?:[.,]\\d{1,3})?)\\s*[x×]\\s*)?";
const amountLast = new RegExp(
  `^(.+?)(?:\\s*[:=]\\s*|\\s+[–-]\\s+|\\s+(?:for|was|por|foi|deu)\\s+|\\s+)${times}${money}$`,
  "i",
);
const amountFirst = new RegExp(
  `^${times}${money}\\s+(?:(?:on|for|de|no|na|em|com)\\s+)?(\\D.*)$`,
  "i",
);

function capitalized(text: string) {
  return /^.[A-Z]/.test(text) ? text : text.charAt(0).toUpperCase() + text.slice(1);
}

function amountOf(sign: string, digits: string) {
  const cents = /[.,](\d{1,2})$/.exec(digits) ?? /(?<=^0)[.,](\d+)$/.exec(digits);
  const whole = (cents ? digits.slice(0, cents.index) : digits).replace(/[.,]/g, "");
  const value = Number(`${whole || "0"}.${cents?.[1] ?? "0"}`);
  return sign === "-" || sign === "−" ? -value : value;
}

function thingsIn(text: string, listKind: ListKind): string[] {
  const written = text.trim();
  if (written.includes("\n")) {
    return written.split(/\n+/).map((line) => line.replace(lineMark, ""));
  }
  if (written.includes("://")) return [written];
  const things = written
    .split(comma)
    .flatMap((thing) =>
      listKind === "simple" || listKind === "kanban" ? [thing] : thing.split(andBeforeNumber),
    );
  if (comma.test(written)) things.push(...things.pop()!.split(andBetween));
  return things.map((thing) => thing.replace(firstAnd, "").trim()).filter(Boolean);
}

function counted(thing: string): NewItem | undefined {
  const item = (name: string, count: number): NewItem => ({
    name: capitalized(name),
    kind: "stepper",
    count,
  });
  const dozen = dozens.exec(thing);
  if (dozen?.[2]) return item(dozen[2], dozen[1] ? 6 : 12);
  const first = countFirst.exec(thing);
  if (first?.[1] && first[2]) {
    return item(first[2], numberWords.get(first[1].toLowerCase()) ?? Number(first[1]));
  }
  const last = countLast.exec(thing);
  return last?.[1] ? item(last[1], Number(last[2])) : undefined;
}

function priced(thing: string, listKind: ListKind): NewItem | undefined {
  const item = (
    name: string | undefined,
    [count, sign, symbol, digits, word]: (string | undefined)[],
    sure: boolean,
  ): NewItem | undefined => {
    if (!name || !/\D/.test(name) || !digits) return undefined;
    if (!sure && !symbol && !word && !/[.,]\d{2}$/.test(digits)) return undefined;
    const amount = amountOf(sign ?? "", digits);
    if (Math.abs(amount) > limits.amount) return undefined;
    return {
      name: capitalized(name.trim()),
      kind: "calculator",
      amount,
      ...(count === undefined ? {} : { count: Number(count.replace(",", ".")) }),
    };
  };
  const last = amountLast.exec(thing);
  if (last) return item(last[1], last.slice(2), listKind === "calculator");
  const first = amountFirst.exec(thing);
  return first ? item(first[6], first.slice(1, 6), false) : undefined;
}

function itemFrom(thing: string, listKind: ListKind, alone: boolean): NewItem {
  const clean = thing.replace(/[,;:.]+$/, "").trim();
  const read =
    listKind === "stepper"
      ? counted(clean)
      : listKind === "calculator"
        ? priced(clean, listKind)
        : listKind === "multi"
          ? (priced(clean, listKind) ?? counted(clean))
          : undefined;
  if (read && read.name.length <= limits.nameLength) return read;
  return noteAsItem(listKind, alone || clean === "" ? thing : capitalized(clean));
}

const sameName = (one: NewItem, other: NewItem) =>
  one.name.toLowerCase() === other.name.toLowerCase();

export function typedItems(
  text: string,
  listKind: ListKind,
  organized: readonly NewItem[] = [],
): NewItem[] {
  const things = thingsIn(text, listKind);
  const items = things.map((thing) => itemFrom(thing, listKind, things.length === 1));
  return items.map((item, index) => {
    const before =
      organized.find((entry) => sameName(entry, item)) ??
      (organized.length === items.length ? organized[index] : undefined);
    if (!before) return item;
    const { count: _count, amount: _amount, ...details } = before;
    return item.kind === "simple" ? { ...details, name: item.name } : { ...details, ...item };
  });
}

export function typedText(
  items: readonly NewItem[],
  listKind: ListKind,
  decimalMark: "." | ",",
): string {
  const written = items.map((item) => {
    if (item.kind === "stepper" && (listKind === "multi" || (item.count ?? 1) !== 1))
      return `${item.count ?? 1} ${item.name}`;
    if (item.kind === "calculator" && item.amount !== undefined) {
      const whole = listKind === "calculator" && Number.isInteger(item.amount);
      const amount = whole ? String(item.amount) : item.amount.toFixed(2);
      const times = item.count === undefined || item.count === 1 ? "" : `${item.count} x `;
      return `${item.name} ${`${times}${amount}`.replaceAll(".", decimalMark)}`;
    }
    if (sameName(itemFrom(item.name, listKind, false), item)) return item.name;
    return listKind === "calculator" ? `${item.name} 0` : `1 ${item.name}`;
  });
  const line = written.join(", ");
  const read = typedItems(line, listKind);
  const readsBack =
    read.length === items.length &&
    read.every((item, index) => {
      const meant = items[index]!;
      return (
        sameName(item, meant) &&
        (item.count ?? 1) === (meant.count ?? 1) &&
        (item.amount ?? 0) === (meant.amount ?? 0)
      );
    });
  return readsBack ? line : written.join("\n");
}

const numberInside = new RegExp(`\\S\\s+(?:\\d{1,4}|${numberWord})\\s+\\S`, "i");

export function worthOrganizing(items: readonly NewItem[], listKind: ListKind): boolean {
  const holdsNumbers = listKind !== "simple" && listKind !== "kanban";
  return items.some(
    ({ name, notes }) =>
      notes !== undefined ||
      name.split(" ").length > (holdsNumbers ? 4 : 6) ||
      (holdsNumbers && numberInside.test(name)),
  );
}
