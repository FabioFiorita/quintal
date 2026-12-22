import {
  cutBetweenCharacters,
  nearestPaletteColor,
  packedRgba,
  type ImportReport,
} from "@quintal/import/client";
import type { OldRow } from "@quintal/import/device";
import {
  itemKinds,
  limits,
  listKinds,
  v4ImportPayloadSchema,
  type ItemKind,
  type ItemSort,
  type ListKind,
  type Stage,
  type V4ImportPayload,
} from "@tastik/contracts";
import { listIcon } from "./icons.ts";

export interface OldTastikRows {
  readonly lists: readonly OldRow[];
  readonly listTags: readonly OldRow[];
  readonly items: readonly OldRow[];
  readonly sharedWithMe: ReadonlySet<string>;
}

export interface OldTastikSummary {
  readonly lists: number;
  readonly items: number;
  readonly tags: number;
  readonly shared: number;
}

export interface CleanedTastik {
  readonly payload: V4ImportPayload;
  readonly summary: OldTastikSummary;
  readonly report: ImportReport;
}

type ImportList = V4ImportPayload["lists"][number];
type ImportItem = ImportList["items"][number];

interface Cleaning {
  readonly now: Date;
  readonly untitled: { readonly list: string; readonly item: string };
  readonly change: <Value>(value: Value) => Value;
  readonly leaveBehind: (count: number) => void;
}

interface ListTags {
  readonly byId: Map<string, string>;
  readonly names: string[];
}

const hues = {
  red: 25,
  orange: 48,
  amber: 75,
  green: 150,
  teal: 185,
  sky: 232,
  blue: 262,
  violet: 295,
  pink: 350,
} as const;

const sorts: Record<string, ItemSort> = {
  created_at: "created",
  updated_at: "updated",
  name: "name",
};
const stages: Record<string, Stage> = { todo: "todo", in_progress: "doing", done: "done" };
const urlPattern = /^https?:\/\/\S+$/i;

const text = (value: OldRow[string] | undefined) => (typeof value === "string" ? value : null);
const number = (value: OldRow[string] | undefined) => (typeof value === "number" ? value : null);
const flag = (value: OldRow[string] | undefined) => value === 1;
const toThousandths = (value: number) => Math.round(value * 1000) / 1000;
const smallestStep = 0.001;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function earliest(items: readonly OldRow[]) {
  const times = items.map((item) => number(item.created_at)).filter((time) => time !== null);
  return times.length === 0 ? null : Math.min(...times);
}

function isKind<Kind extends string>(kinds: readonly Kind[], value: string | null): value is Kind {
  return value !== null && (kinds as readonly string[]).includes(value);
}

const oneLine = (value: string | null) => (value ?? "").trim().replace(/\s+/g, " ");
const createdFirst = (a: OldRow, b: OldRow) =>
  (number(a.created_at) ?? 0) - (number(b.created_at) ?? 0);

function cleanName({ change }: Cleaning, value: string | null, fallback: string) {
  const spaced = oneLine(value);
  if (spaced === "") return change(fallback);
  if (spaced.length > limits.nameLength)
    return change(cutBetweenCharacters(spaced, limits.nameLength).trim());
  return spaced;
}

function when({ now }: Cleaning, ...candidates: (number | null)[]) {
  const known = candidates.find((value) => value !== null && Number.isFinite(value));
  return new Date(known ?? now.getTime()).toISOString();
}

function isLink(link: string) {
  return link.length <= limits.urlLength && urlPattern.test(link) && URL.canParse(link);
}

function linkAndNotes({ change }: Cleaning, item: OldRow) {
  const link = text(item.url)?.trim() ?? "";
  const written = text(item.notes) ?? "";
  const misplaced = link !== "" && !isLink(link);
  const notes = misplaced ? change(written === "" ? link : `${written}\n${link}`) : written;
  return {
    url: link === "" || misplaced ? null : link,
    notes:
      notes.length > limits.notesLength
        ? change(cutBetweenCharacters(notes, limits.notesLength))
        : notes,
  };
}

function addTag({ change, leaveBehind }: Cleaning, tags: ListTags, id: string, tag: OldRow) {
  const spaced = oneLine(text(tag.name));
  if (spaced === "") {
    change(null);
    return;
  }
  const name = cutBetweenCharacters(spaced, limits.nameLength).trim();
  if (name !== spaced) change(null);
  const same = tags.names.find((known) => known.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (same) {
    tags.byId.set(id, same);
    return;
  }
  if (tags.names.length >= limits.tagsPerList) {
    leaveBehind(1);
    return;
  }
  tags.names.push(name);
  tags.byId.set(id, name);
}

function tagsOfLists(
  cleaning: Cleaning,
  rows: readonly OldRow[],
  listIds: ReadonlySet<string | null>,
) {
  const tagsByList = new Map<string, ListTags>();
  for (const tag of rows) {
    const listId = text(tag.list_id);
    const id = text(tag.id);
    if (listId === null || id === null || !listIds.has(listId)) continue;
    const tags = tagsByList.get(listId) ?? { byId: new Map(), names: [] };
    tagsByList.set(listId, tags);
    addTag(cleaning, tags, id, tag);
  }
  return tagsByList;
}

function itemsOfLists(rows: readonly OldRow[]) {
  const itemsByList = new Map<string, OldRow[]>();
  for (const item of rows) {
    const listId = text(item.list_id);
    if (listId === null) continue;
    itemsByList.set(listId, [...(itemsByList.get(listId) ?? []), item]);
  }
  return itemsByList;
}

function kindOfItem({ change }: Cleaning, own: string | null, listKind: ListKind): ItemKind {
  if (listKind !== "multi") return listKind;
  if (own === null) return "simple";
  return isKind(itemKinds, own) ? own : change("simple");
}

function cleanCount({ change }: Cleaning, value: number) {
  if (value < 0) change(null);
  const count = clamp(toThousandths(value), -limits.count, limits.count);
  if (count !== toThousandths(value)) change(null);
  return count;
}

function cleanStep({ change }: Cleaning, step: number) {
  if (step <= 0) return change(1);
  if (toThousandths(step) <= 0) return change(smallestStep);
  return step > limits.step ? change(limits.step) : step;
}

function cleanAmount({ change }: Cleaning, value: number) {
  const amount = clamp(value, -limits.amount, limits.amount);
  if (amount !== value) change(null);
  return amount;
}

function cleanItem(
  cleaning: Cleaning,
  item: OldRow,
  listKind: ListKind,
  tags: ReadonlyMap<string, string>,
): ImportItem {
  const kind = kindOfItem(cleaning, text(item.type), listKind);
  const base = {
    name: cleanName(cleaning, text(item.name), cleaning.untitled.item),
    ...linkAndNotes(cleaning, item),
    tag: tags.get(text(item.tag_id) ?? "") ?? null,
    createdAt: when(cleaning, number(item.created_at), number(item.updated_at)),
    updatedAt: when(cleaning, number(item.updated_at), number(item.created_at)),
  };
  const done = flag(item.completed);
  const value = number(item.value) ?? 0;
  switch (kind) {
    case "kanban": {
      const stage = stages[text(item.status) ?? "todo"] ?? cleaning.change("todo");
      return { ...base, kind, stage };
    }
    case "stepper": {
      const count = cleanCount(cleaning, value);
      return { ...base, kind, done, count, step: cleanStep(cleaning, number(item.step) ?? 1) };
    }
    case "calculator":
      return { ...base, kind, done, amount: cleanAmount(cleaning, value) };
    case "simple":
      return { ...base, kind, done };
  }
}

function compareBy(by: ItemSort) {
  if (by === "name")
    return (a: OldRow, b: OldRow) => (text(a.name) ?? "").localeCompare(text(b.name) ?? "");
  const time = (item: OldRow) => number(by === "updated" ? item.updated_at : item.created_at) ?? 0;
  return (a: OldRow, b: OldRow) => time(a) - time(b);
}

function itemOrder({ by, ascending }: ImportList["itemSort"]) {
  const compare = compareBy(by);
  return (a: OldRow, b: OldRow) =>
    (ascending ? compare(a, b) : -compare(a, b)) ||
    createdFirst(a, b) ||
    (text(a.id) ?? "").localeCompare(text(b.id) ?? "");
}

function cleanList(
  cleaning: Cleaning,
  list: OldRow,
  items: readonly OldRow[],
  tags: ListTags | undefined,
  room: number,
): ImportList {
  const type = text(list.type);
  const kind: ListKind = isKind(listKinds, type) ? type : cleaning.change("simple");
  const itemSort = {
    by: sorts[text(list.sort_by) ?? "created_at"] ?? cleaning.change("created"),
    ascending: list.sort_ascending !== 0,
  };
  const color = number(list.color);
  cleaning.leaveBehind(Math.max(items.length - room, 0));
  return {
    name: cleanName(cleaning, text(list.name), cleaning.untitled.list),
    kind,
    icon: listIcon(text(list.icon)),
    color: color === null ? "green" : nearestPaletteColor(packedRgba(color), hues),
    hideCheckboxes: flag(list.hide_checkbox),
    ...(list.status === "archived" ? { archived: true } : {}),
    showTotal: kind === "calculator" || flag(list.show_total),
    showCompleted: list.show_completed !== 0,
    itemSort,
    tags: tags?.names ?? [],
    items: [...items]
      .sort(itemOrder(itemSort))
      .slice(0, room)
      .map((item) => cleanItem(cleaning, item, kind, tags?.byId ?? new Map())),
    createdAt: when(cleaning, number(list.created_at), number(list.updated_at), earliest(items)),
    updatedAt: when(cleaning, number(list.updated_at), number(list.created_at)),
  };
}

export function cleanOldTastik(
  rows: OldTastikRows,
  { now, untitled }: Pick<Cleaning, "now" | "untitled">,
): CleanedTastik {
  let adjusted = 0;
  let leftBehind = 0;
  const cleaning: Cleaning = {
    now,
    untitled,
    change: (value) => {
      adjusted += 1;
      return value;
    },
    leaveBehind: (count) => {
      leftBehind += count;
    },
  };
  const own = rows.lists.filter((list) => !rows.sharedWithMe.has(text(list.id) ?? ""));
  const tagsByList = tagsOfLists(
    cleaning,
    rows.listTags,
    new Set(own.map((list) => text(list.id))),
  );
  const itemsByList = itemsOfLists(rows.items);

  const lists: ImportList[] = [];
  let itemTotal = 0;
  for (const list of [...own].sort(createdFirst)) {
    const id = text(list.id) ?? "";
    const items = itemsByList.get(id) ?? [];
    if (lists.length >= limits.listsPerAccount) {
      cleaning.leaveBehind(1 + items.length);
      continue;
    }
    const room = Math.min(limits.itemsPerList, limits.importedItems - itemTotal);
    const cleaned = cleanList(cleaning, list, items, tagsByList.get(id), room);
    if (!v4ImportPayloadSchema.safeParse({ lists: [cleaned] }).success) {
      cleaning.leaveBehind(1 + cleaned.items.length);
      continue;
    }
    itemTotal += cleaned.items.length;
    lists.push(cleaned);
  }

  return {
    payload: { lists },
    summary: {
      lists: lists.length,
      items: itemTotal,
      tags: lists.reduce((total, list) => total + list.tags.length, 0),
      shared: rows.lists.length - own.length,
    },
    report: { adjusted, leftBehind },
  };
}
