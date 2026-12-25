import type { z } from "zod";
import { isDone } from "./items.pure.ts";
import type {
  Item,
  itemEditSchema,
  ListDetail,
  OrganizeAnswer,
  OrganizedItems,
  OrganizeItems,
} from "./schemas.ts";
import { limits } from "./values.pure.ts";

export type ItemEdit = z.infer<typeof itemEditSchema>;

type Organizable = Pick<Item, "id" | "version" | "name" | "notes" | "url" | "tagId">;

const shortNameWords = 3;
const cutMark = "…";
const word = /[\p{L}\p{M}\p{N}]+(?:[.,'’:/@_-][\p{L}\p{M}\p{N}]+)*/gu;
const symbol = /[^\p{L}\p{M}\p{N}\p{P}\s]|%/gu;
const link = /https?:\/\/[^\s<>"…]+/i;
const anyLink = /(?:[a-z][a-z\d+.-]*:\/\/|www\.)\S+|\S+\.\p{L}{2,}(?:[/#]|\?(?=\S)|:(?=\d))\S*/giu;
const afterLink = /(?:[.,;:!?'}]|(?<!\([^)]*)\)|(?<!\[[^\]]*)\])+$/;
const closing: Record<string, string> = { "(": ")", "[": "]", "<": ">", '"': '"' };
const leadingMarks = /^(?:\s|[,;:](?!\d)|\.{2,}|\.(?![\p{L}\d])|[–—-]+(?=\s|$))+/u;
const trailingMarks = /(?:[\s,;:–—]|(?<=\s)-+)+$/;
const attachedMinus = /^-+(?=\s|$)/;

function wordsIn(text: string) {
  return (text.match(word) ?? []).map((found) => found.toLowerCase());
}

function onOneLine(text: string) {
  return text.trim().replace(/\s+/g, " ");
}

function capitalized(text: string) {
  return /^(?:https?:|\S*[\p{Lu}\d])/u.test(text)
    ? text
    : text.charAt(0).toUpperCase() + text.slice(1);
}

function joined(start: string, end: string) {
  const opened = start.slice(-1);
  if (opened !== "" && closing[opened] === end.charAt(0)) {
    return joined(start.slice(0, -1), end.slice(1));
  }
  const [before, after] = [start.trimEnd(), end.trimStart()];
  if (before === "") return after.replace(leadingMarks, "");
  if (after === "") return before.replace(trailingMarks, "");
  return /^[,;:.!?)]+(?:\s|$)/.test(after) ? `${before}${after}` : `${before} ${after}`;
}

function withoutLink({ name, url }: Pick<Item, "name" | "url">) {
  const whole = { text: name, url };
  const found = link.exec(name);
  if (!found || name[found.index + found[0].length] === cutMark) return whole;
  const address = found[0].replace(afterLink, "");
  if (!URL.canParse(address) || (url !== null && url !== address)) return whole;
  const text = joined(name.slice(0, found.index), name.slice(found.index + address.length));
  return wordsIn(text).length === 0 ? whole : { text, url: address };
}

export function textToOrganize(item: Pick<Item, "name" | "url">) {
  return onOneLine(withoutLink(item).text.replace(anyLink, " "));
}

function needsOrganizing(item: Pick<Item, "name" | "url" | "tagId">, hasTags: boolean) {
  const { text } = withoutLink(item);
  if (wordsIn(textToOrganize(item)).length === 0) return false;
  return (
    text !== item.name || wordsIn(text).length > shortNameWords || (hasTags && item.tagId === null)
  );
}

export function itemsToOrganize<Listed extends Item>(
  { items, tags }: { items: readonly Listed[]; tags: readonly unknown[] },
  chosen?: OrganizeItems,
) {
  const ids = chosen?.scope === "list" ? new Set(chosen.itemIds) : undefined;
  return items.filter(
    (item) =>
      (chosen?.scope === "item"
        ? item.id === chosen.itemId
        : !isDone(item) && (ids?.has(item.id) ?? true)) && needsOrganizing(item, tags.length > 0),
  );
}

export function organizeParts<Entry>(items: readonly Entry[]): Entry[][] {
  const size = limits.organizedPerRequest;
  return Array.from({ length: Math.ceil(items.length / size) }, (_, part) =>
    items.slice(part * size, (part + 1) * size),
  );
}

function startsWithTitle(text: string, title: string) {
  if (text.slice(0, title.length).toLowerCase() !== title.toLowerCase()) return undefined;
  const name = text.slice(0, title.length);
  const rest = text.slice(title.length);
  if (attachedMinus.test(rest)) return undefined;
  const details = rest.replace(leadingMarks, "");
  const kept = [...wordsIn(name), ...wordsIn(details)].join(" ");
  return kept === wordsIn(text).join(" ") ? { name, details } : undefined;
}

function holdsEvery(available: readonly string[], used: readonly string[]) {
  const left = [...available];
  return used.every((one) => {
    const at = left.indexOf(one);
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  });
}

function split(text: string, suggested: string) {
  const title = onOneLine(suggested).replace(trailingMarks, "");
  const titleWords = wordsIn(title);
  const textWords = wordsIn(text);
  if (titleWords.length === 0 || titleWords.length >= textWords.length) return undefined;
  if (!holdsEvery(textWords, titleWords)) return undefined;
  if (title.match(symbol)?.some((used) => !text.includes(used))) return undefined;
  const parts = startsWithTitle(text, title) ?? { name: title, details: text };
  return { name: capitalized(parts.name), details: parts.details };
}

function withDetails(notes: string, details: string, text: string) {
  const uncut = text.endsWith(cutMark) ? text.slice(0, -1).trimEnd() : text;
  if (onOneLine(notes).includes(uncut)) return notes;
  return notes === "" ? details : `${details}\n\n${notes}`;
}

function named(text: string, notes: string, title: string | null) {
  const unchanged = { name: text, notes };
  if (title === null || wordsIn(text).length <= shortNameWords) return unchanged;
  const parts = split(text, title);
  if (!parts || parts.name.length > limits.nameLength) return unchanged;
  const together = withDetails(notes, parts.details, text);
  return together.length > limits.notesLength ? unchanged : { name: parts.name, notes: together };
}

function organizedItem(
  item: Organizable,
  { title, tagId }: { title: string | null; tagId: string | undefined },
): ItemEdit | undefined {
  const { text, url } = withoutLink(item);
  const { name, notes } = named(text, item.notes, title);
  const changes = {
    ...(name === item.name ? {} : { name }),
    ...(notes === item.notes ? {} : { notes }),
    ...(url === item.url ? {} : { url }),
    ...(tagId === undefined || item.tagId !== null ? {} : { tagId }),
  };
  if (Object.keys(changes).length === 0) return undefined;
  return { id: item.id, version: item.version, ...changes };
}

export function organizedItems(
  parts: readonly (readonly Organizable[])[],
  answers: readonly (OrganizeAnswer | undefined)[],
  tagIdNamed: (name: string) => string | undefined,
): OrganizedItems {
  const changes = parts.flatMap((part, index) => {
    const suggested = new Map(answers[index]?.items.map((entry) => [entry.item, entry]));
    if (!answers[index]) return [];
    return part.flatMap((item, position) => {
      const { title, tag } = suggested.get(position + 1) ?? { title: null, tag: null };
      const tagId = tag === null ? undefined : tagIdNamed(tag);
      const edit = organizedItem(item, { title, tagId });
      if (!edit) return [];
      const { name, notes, url } = item;
      return [{ before: { name, notes, url, tagId: item.tagId }, edit }];
    });
  });
  const unread = parts.filter((_, index) => !answers[index]).flat().length;
  return { changes, unread };
}

const editedFields = ["name", "notes", "url", "tagId"] as const;

function holdsEdit(item: Item | undefined, edit: ItemEdit) {
  return (
    item?.version === edit.version + 1 &&
    editedFields.every((field) => edit[field] === undefined || edit[field] === item[field])
  );
}

export function savedChanges(
  { items, tags }: Pick<ListDetail, "items" | "tags">,
  changes: readonly OrganizedItems["changes"][number][],
) {
  const listed = new Map(items.map((item) => [item.id, item]));
  const tagIds = new Set(tags.map(({ id }) => id));
  return changes.filter(({ edit }) => {
    const tagDeleted = edit.tagId != null && !tagIds.has(edit.tagId);
    return holdsEdit(listed.get(edit.id), tagDeleted ? { ...edit, tagId: null } : edit);
  });
}

export function editsNotSaved({ items }: Pick<ListDetail, "items">, edits: readonly ItemEdit[]) {
  const listed = new Map(items.map((item) => [item.id, item]));
  return edits.filter((edit) => listed.has(edit.id) && !holdsEdit(listed.get(edit.id), edit));
}

export function undoingEdits(changes: OrganizedItems["changes"]): ItemEdit[] {
  return changes.map(({ before, edit }) => ({
    id: edit.id,
    version: edit.version + 1,
    ...(edit.name === undefined ? {} : { name: before.name }),
    ...(edit.notes === undefined ? {} : { notes: before.notes }),
    ...(edit.url === undefined ? {} : { url: before.url }),
    ...(edit.tagId === undefined ? {} : { tagId: before.tagId }),
  }));
}
