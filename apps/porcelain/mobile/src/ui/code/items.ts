import type { NoteWords } from "../note-row.tsx";
import {
  linesOf,
  sectionsOf,
  type Hunk,
  type ChangeSide,
  type Span,
  type Token,
} from "@porcelain/contracts/rules";

export interface CodeRange {
  readonly side: ChangeSide;
  readonly startLine: number;
  readonly endLine: number;
}

export interface ChosenLines {
  readonly anchor: number;
  readonly range: CodeRange;
}

export function withLine(
  chosen: ChosenLines | undefined,
  side: ChangeSide,
  line: number,
): ChosenLines | undefined {
  const again = chosen?.range.side === side ? chosen : undefined;
  if (again && again.range.startLine === again.range.endLine && line === again.anchor) return;
  const anchor = again?.anchor ?? line;
  return {
    anchor,
    range: { side, startLine: Math.min(anchor, line), endLine: Math.max(anchor, line) },
  };
}

export interface CodeNote extends CodeRange, NoteWords {
  readonly id: string;
  readonly isAlert?: boolean;
}

export interface CitedLines {
  readonly startLine: number;
  readonly endLine: number;
  readonly side?: "before" | undefined;
}

export type CodeItem =
  | {
      readonly kind: "line";
      readonly number: number | null;
      readonly change: "same" | "added" | "removed";
      readonly text: string;
      readonly cited: boolean;
      readonly alerted: boolean;
      readonly tokens?: readonly Token[] | undefined;
      readonly mark?: Span | undefined;
    }
  | { readonly kind: "gap"; readonly from: number; readonly to: number }
  | { readonly kind: "note"; readonly note: CodeNote };

type CodeLineItem = Extract<CodeItem, { kind: "line" }>;

type Lines = readonly (readonly Token[])[] | null;

const around = 3;

const holds = (
  { side = "after", startLine, endLine }: CitedLines | CodeRange,
  at: ChangeSide,
  line: number | null,
) => line !== null && side === at && line >= startLine && line <= endLine;

const lookOf = (
  cited: CitedLines | undefined,
  notes: readonly CodeNote[],
  side: ChangeSide,
  line: number | null,
) => ({
  cited: cited !== undefined && holds(cited, side, line),
  alerted: notes.some((note) => note.isAlert === true && holds(note, side, line)),
});

export const sideOf = ({ change }: Pick<CodeLineItem, "change">): CodeRange["side"] =>
  change === "removed" ? "before" : "after";

export const isWithin = (range: CodeRange | undefined, item: CodeLineItem) =>
  range !== undefined &&
  item.number !== null &&
  sideOf(item) === range.side &&
  item.number >= range.startLine &&
  item.number <= range.endLine;

function withNotes(items: readonly CodeItem[], notes: readonly CodeNote[]): readonly CodeItem[] {
  if (notes.length === 0) return items;
  return items.flatMap((item): CodeItem[] => {
    if (item.kind !== "line") return [item];
    const under = notes.filter(
      ({ side, endLine }) => side === sideOf(item) && endLine === item.number,
    );
    return [item, ...under.map((note) => ({ kind: "note", note }) as const)];
  });
}

export function fileItems(
  code: string,
  tokens: Lines,
  cited: CitedLines | undefined,
  notes: readonly CodeNote[] = [],
): readonly CodeItem[] {
  const items = linesOf(code).map((text, index): CodeItem => ({
    kind: "line",
    number: index + 1,
    change: "same",
    text,
    ...lookOf(cited, notes, "after", index + 1),
    tokens: tokens?.[index],
  }));
  return withNotes(items, notes);
}

export function diffItems({
  hunks,
  after,
  opened,
  beforeTokens,
  afterTokens,
  cited,
  notes = [],
}: {
  hunks: readonly Hunk[];
  after: string | null;
  opened: readonly Span[];
  beforeTokens: Lines;
  afterTokens: Lines;
  cited: CitedLines | undefined;
  notes?: readonly CodeNote[];
}): readonly CodeItem[] {
  const revealed = [
    ...opened,
    ...(cited && !cited.side
      ? [{ from: cited.startLine - around, to: cited.endLine + around }]
      : []),
    ...notes
      .filter(({ side }) => side === "after")
      .map(({ startLine, endLine }) => ({ from: startLine, to: endLine })),
  ];
  const items = sectionsOf(hunks, after === null ? null : linesOf(after), revealed).flatMap(
    (section) =>
      section.kind === "gap"
        ? [section]
        : section.rows.map((row): CodeItem => {
            const removed = row.kind === "removed";
            const number = removed ? row.before : row.after;
            const look = lookOf(cited, notes, removed ? "before" : "after", number);
            const tokens = removed ? beforeTokens : afterTokens;
            return {
              kind: "line",
              number,
              change: row.kind,
              text: row.text,
              ...look,
              tokens: number === null ? undefined : tokens?.[number - 1],
              mark: look.cited || look.alerted ? undefined : row.mark,
            };
          }),
  );
  return withNotes(items, notes);
}

export function firstShown(items: readonly CodeItem[], note?: string) {
  const at = items.findIndex((item) => item.kind === "note" && item.note.id === note);
  if (at !== -1) return at;
  return items.findIndex((item) => item.kind === "line" && item.cited);
}
