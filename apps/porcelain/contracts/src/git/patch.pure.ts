import type { ChangeSide } from "../values.pure.ts";

export interface DiffRow {
  readonly kind: "same" | "added" | "removed";
  readonly before: number | null;
  readonly after: number | null;
  readonly text: string;
  readonly mark?: Span;
}

export interface Span {
  readonly from: number;
  readonly to: number;
}

export interface Hunk {
  readonly beforeStart: number;
  readonly afterStart: number;
  readonly rows: readonly DiffRow[];
}

export interface FilePatch {
  readonly path: string;
  readonly hunks: readonly Hunk[];
}

export type Section =
  | { readonly kind: "rows"; readonly rows: readonly DiffRow[] }
  | { readonly kind: "gap"; readonly from: number; readonly to: number };

const worthHiding = 3;
const hunkHeader = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

const insideWord = (text: string, at: number) =>
  at > 0 && at < text.length && /^\w\w$/.test(text.slice(at - 1, at + 1));

function markPair(removed: DiffRow, added: DiffRow): readonly [DiffRow, DiffRow] {
  const [a, b] = [removed.text, added.text];
  const shortest = Math.min(a.length, b.length);
  let start = 0;
  while (start < shortest && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < shortest - start && a.at(-1 - end) === b.at(-1 - end)) end += 1;
  while (insideWord(a, start) || insideWord(b, start)) start -= 1;
  while (insideWord(a, a.length - end) || insideWord(b, b.length - end)) end -= 1;
  if (a.slice(0, start).trim().length + end < shortest / 4) return [removed, added];
  return [
    { ...removed, mark: { from: start, to: a.length - end } },
    { ...added, mark: { from: start, to: b.length - end } },
  ];
}

function withMarks(rows: readonly DiffRow[]): DiffRow[] {
  const marked = [...rows];
  let at = 0;
  while (at < marked.length) {
    const removedAt = at;
    while (marked[at]?.kind === "removed") at += 1;
    const addedAt = at;
    while (marked[at]?.kind === "added") at += 1;
    const pairs = Math.min(addedAt - removedAt, at - addedAt);
    for (let pair = 0; pair < pairs; pair += 1) {
      const [removed, added] = [marked[removedAt + pair], marked[addedAt + pair]];
      if (!removed || !added) continue;
      [marked[removedAt + pair], marked[addedAt + pair]] = markPair(removed, added);
    }
    if (at === removedAt) at += 1;
  }
  return marked;
}

function readHunk(header: RegExpExecArray, lines: readonly string[]): Hunk {
  const [beforeStart, afterStart] = [Number(header[1]), Number(header[2])];
  let [before, after] = [beforeStart, afterStart];
  const rows: DiffRow[] = [];
  for (const line of lines) {
    const text = line.slice(1);
    if (line.startsWith("+")) rows.push({ kind: "added", before: null, after: after++, text });
    else if (line.startsWith("-"))
      rows.push({ kind: "removed", before: before++, after: null, text });
    else if (line.startsWith(" "))
      rows.push({ kind: "same", before: before++, after: after++, text });
  }
  return { beforeStart, afterStart, rows: withMarks(rows) };
}

const namedIn = (line: string | undefined) =>
  line === undefined || line === "/dev/null" ? undefined : line.replace(/^[ab]\//, "");

function readFile(source: string): FilePatch {
  const lines = source.split("\n");
  const starts = lines.flatMap((line, index) => (hunkHeader.test(line) ? [index] : []));
  const head = lines.slice(0, starts[0] ?? lines.length);
  const after = head.find((line) => line.startsWith("+++ "))?.slice(4);
  const before = head.find((line) => line.startsWith("--- "))?.slice(4);
  return {
    path: namedIn(after) ?? namedIn(before) ?? "",
    hunks: starts.map((start, index) =>
      readHunk(hunkHeader.exec(lines[start] ?? "")!, lines.slice(start + 1, starts[index + 1])),
    ),
  };
}

export const filesIn = (patch: string) =>
  patch.split(/^(?=diff --git )/m).filter((source) => source.startsWith("diff --git "));

export function parsePatch(patch: string): FilePatch[] {
  return filesIn(patch).map(readFile);
}

function plainRows(lines: readonly string[], from: number, to: number, shift: number): DiffRow[] {
  return lines.slice(from - 1, to).map((text, index) => ({
    kind: "same",
    before: from + index + shift,
    after: from + index,
    text,
  }));
}

function cutGap(
  lines: readonly string[],
  { from, to }: Span,
  shift: number,
  revealed: readonly Span[],
): Section[] {
  const gap = (first: number, last: number): Section =>
    last - first < worthHiding
      ? { kind: "rows", rows: plainRows(lines, first, last, shift) }
      : { kind: "gap", from: first, to: last };
  const sections: Section[] = [];
  let next = from;
  const inside = revealed
    .map((span) => ({ from: Math.max(from, span.from), to: Math.min(to, span.to) }))
    .filter((span) => span.from <= span.to)
    .sort((a, b) => a.from - b.from);
  for (const span of inside) {
    const start = Math.max(next, span.from);
    if (start > span.to) continue;
    if (start > next) sections.push(gap(next, start - 1));
    sections.push({ kind: "rows", rows: plainRows(lines, start, span.to, shift) });
    next = span.to + 1;
  }
  if (next <= to) sections.push(gap(next, to));
  return sections;
}

export function sectionsOf(
  hunks: readonly Hunk[],
  after: readonly string[] | null,
  revealed: readonly Span[],
): Section[] {
  const sections: Section[] = [];
  let next = 1;
  let shift = 0;
  for (const { beforeStart, afterStart, rows } of hunks) {
    const added = rows.filter(({ after: line }) => line !== null).length;
    const kept = rows.filter(({ before: line }) => line !== null).length;
    const start = added === 0 ? afterStart + 1 : afterStart;
    const between = { from: next, to: start - 1 };
    if (after && next < start) sections.push(...cutGap(after, between, shift, revealed));
    else if (next < start) sections.push({ kind: "gap", ...between });
    sections.push({ kind: "rows", rows });
    next = start + added;
    shift = (kept === 0 ? beforeStart + 1 : beforeStart) + kept - next;
  }
  if (after && next <= after.length)
    sections.push(...cutGap(after, { from: next, to: after.length }, shift, revealed));
  return joined(sections);
}

function joined(sections: readonly Section[]): Section[] {
  const result: Section[] = [];
  for (const section of sections) {
    const last = result.at(-1);
    if (last?.kind === "rows" && section.kind === "rows")
      result[result.length - 1] = { kind: "rows", rows: [...last.rows, ...section.rows] };
    else result.push(section);
  }
  return result;
}

export type SplitRow = readonly [DiffRow | undefined, DiffRow | undefined];

export function sideBySide(rows: readonly DiffRow[]): SplitRow[] {
  const pairs: SplitRow[] = [];
  let removed: DiffRow[] = [];
  let added: DiffRow[] = [];
  const flush = () => {
    for (let at = 0; at < Math.max(removed.length, added.length); at += 1)
      pairs.push([removed[at], added[at]]);
    removed = [];
    added = [];
  };
  for (const row of rows) {
    if (row.kind === "removed") removed.push(row);
    else if (row.kind === "added") added.push(row);
    else {
      flush();
      pairs.push([row, row]);
    }
  }
  flush();
  return pairs;
}

export function knownLines(hunks: readonly Hunk[], side: ChangeSide) {
  const lines: string[] = [];
  for (const { rows } of hunks) {
    for (const row of rows) {
      const number = row[side];
      if (number !== null) lines[number - 1] = row.text;
    }
  }
  return Array.from(lines, (line) => line ?? "").join("\n");
}

export function splitAfter(pairs: readonly SplitRow[], ends: (pair: SplitRow) => boolean) {
  const parts: SplitRow[][] = [[]];
  for (const [at, pair] of pairs.entries()) {
    parts.at(-1)!.push(pair);
    if (at < pairs.length - 1 && ends(pair)) parts.push([]);
  }
  return parts;
}

const tab = 8;

export function longestLine(sections: readonly Section[]) {
  let longest = 0;
  for (const section of sections) {
    if (section.kind === "gap") continue;
    for (const { text } of section.rows) {
      longest = Math.max(longest, text.length + (text.split("\t").length - 1) * (tab - 1));
    }
  }
  return longest;
}
