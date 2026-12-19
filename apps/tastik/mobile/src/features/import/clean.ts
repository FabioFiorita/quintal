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

export function cleanOldTastik(
  rows: OldTastikRows,
  { now, untitled }: { now: Date; untitled: { list: string; item: string } },
): CleanedTastik {
  let adjusted = 0;
  let leftBehind = 0;
  const change = <Value>(value: Value) => {
    adjusted += 1;
    return value;
  };

  function name(value: string | null, fallback: string) {
    const spaced = (value ?? "").trim().replace(/\s+/g, " ");
    if (spaced === "") return change(fallback);
    if (spaced.length > limits.nameLength)
      return change(cutBetweenCharacters(spaced, limits.nameLength).trim());
    return spaced;
  }

  function when(...candidates: (number | null)[]) {
    const known = candidates.find((value) => value !== null && Number.isFinite(value));
    return new Date(known ?? now.getTime()).toISOString();
  }

  function linkAndNotes(url: string | null, notes: string | null) {
    let kept = notes ?? "";
    const link = url?.trim() ?? "";
    let validLink: string | null = null;
    if (link !== "") {
      if (link.length <= limits.urlLength && urlPattern.test(link) && URL.canParse(link)) {
        validLink = link;
      } else {
        kept = change(kept === "" ? link : `${kept}\n${link}`);
      }
    }
    if (kept.length > limits.notesLength)
      kept = change(cutBetweenCharacters(kept, limits.notesLength));
    return { url: validLink, notes: kept };
  }

  const own = rows.lists.filter((list) => !rows.sharedWithMe.has(text(list.id) ?? ""));
  const ownIds = new Set(own.map((list) => text(list.id)));
  const tagsByList = new Map<string, { byId: Map<string, string>; names: string[] }>();
  for (const tag of rows.listTags) {
    const listId = text(tag.list_id);
    const id = text(tag.id);
    if (listId === null || id === null || !ownIds.has(listId)) continue;
    const tags = tagsByList.get(listId) ?? {
      byId: new Map<string, string>(),
      names: [] as string[],
    };
    tagsByList.set(listId, tags);
    const spaced = (text(tag.name) ?? "").trim().replace(/\s+/g, " ");
    if (spaced === "") {
      change(null);
      continue;
    }
    const tagName = cutBetweenCharacters(spaced, limits.nameLength).trim();
    if (tagName !== spaced) change(null);
    const same = tags.names.find(
      (known) => known.toLocaleLowerCase() === tagName.toLocaleLowerCase(),
    );
    if (same) {
      tags.byId.set(id, same);
      continue;
    }
    if (tags.names.length >= limits.tagsPerList) {
      leftBehind += 1;
      continue;
    }
    tags.names.push(tagName);
    tags.byId.set(id, tagName);
  }

  const itemsByList = new Map<string, OldRow[]>();
  for (const item of rows.items) {
    const listId = text(item.list_id);
    if (listId === null) continue;
    itemsByList.set(listId, [...(itemsByList.get(listId) ?? []), item]);
  }

  function cleanItem(item: OldRow, listKind: ListKind, tags: Map<string, string>): ImportItem {
    const ownKind = text(item.type);
    let kind: ItemKind;
    if (listKind !== "multi") kind = listKind;
    else if (ownKind === null) kind = "simple";
    else kind = isKind(itemKinds, ownKind) ? ownKind : change("simple");
    const tagId = text(item.tag_id);
    const base = {
      name: name(text(item.name), untitled.item),
      ...linkAndNotes(text(item.url), text(item.notes)),
      tag: tagId === null ? null : (tags.get(tagId) ?? null),
      createdAt: when(number(item.created_at), number(item.updated_at)),
      updatedAt: when(number(item.updated_at), number(item.created_at)),
    };
    const done = flag(item.completed);
    const value = number(item.value) ?? 0;
    if (kind === "kanban") {
      const stage = stages[text(item.status) ?? "todo"] ?? change("todo");
      return { ...base, kind, stage };
    }
    if (kind === "stepper") {
      if (value < 0) change(null);
      const count = clamp(toThousandths(value), -limits.count, limits.count);
      if (count !== toThousandths(value)) change(null);
      const raw = number(item.step) ?? 1;
      const step =
        raw <= 0
          ? change(1)
          : toThousandths(raw) <= 0
            ? change(smallestStep)
            : raw > limits.step
              ? change(limits.step)
              : raw;
      return { ...base, kind, done, count, step };
    }
    if (kind === "calculator") {
      const amount = clamp(value, -limits.amount, limits.amount);
      if (amount !== value) change(null);
      return { ...base, kind, done, amount };
    }
    return { ...base, kind, done };
  }

  function itemOrder(by: ItemSort, ascending: boolean) {
    const key = (item: OldRow) =>
      by === "name"
        ? (text(item.name) ?? "")
        : (number(by === "updated" ? item.updated_at : item.created_at) ?? 0);
    return (a: OldRow, b: OldRow) => {
      const x = key(a);
      const y = key(b);
      const order =
        typeof x === "string" && typeof y === "string"
          ? x.localeCompare(y)
          : (x as number) - (y as number);
      const tie = (number(a.created_at) ?? 0) - (number(b.created_at) ?? 0);
      return (
        (ascending ? order : -order) || tie || (text(a.id) ?? "").localeCompare(text(b.id) ?? "")
      );
    };
  }

  const oldest = [...own].sort((a, b) => (number(a.created_at) ?? 0) - (number(b.created_at) ?? 0));
  const lists: ImportList[] = [];
  let itemTotal = 0;
  for (const list of oldest) {
    const id = text(list.id) ?? "";
    const items = itemsByList.get(id) ?? [];
    if (lists.length >= limits.listsPerAccount) {
      leftBehind += 1 + items.length;
      continue;
    }
    const type = text(list.type);
    const kind: ListKind = isKind(listKinds, type) ? type : change("simple");
    const by = sorts[text(list.sort_by) ?? "created_at"] ?? change("created");
    const ascending = list.sort_ascending !== 0;
    const tags = tagsByList.get(id) ?? { byId: new Map<string, string>(), names: [] as string[] };
    const room = Math.min(limits.itemsPerList, limits.importedItems - itemTotal);
    const ordered = [...items].sort(itemOrder(by, ascending));
    leftBehind += Math.max(ordered.length - room, 0);
    const kept = ordered
      .slice(0, Math.max(room, 0))
      .map((item) => cleanItem(item, kind, tags.byId));
    const color = number(list.color);
    const cleaned: ImportList = {
      name: name(text(list.name), untitled.list),
      kind,
      icon: listIcon(text(list.icon)),
      color: color === null ? "green" : nearestPaletteColor(packedRgba(color), hues),
      hideCheckboxes: flag(list.hide_checkbox),
      ...(list.status === "archived" ? { archived: true } : {}),
      showTotal: kind === "calculator" || flag(list.show_total),
      showCompleted: list.show_completed !== 0,
      itemSort: { by, ascending },
      tags: tags.names,
      items: kept,
      createdAt: when(number(list.created_at), number(list.updated_at), earliest(items)),
      updatedAt: when(number(list.updated_at), number(list.created_at)),
    };
    if (!v4ImportPayloadSchema.safeParse({ lists: [cleaned] }).success) {
      leftBehind += 1 + kept.length;
      continue;
    }
    itemTotal += kept.length;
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
